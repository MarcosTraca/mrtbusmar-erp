import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Package,
  Plus,
  Search,
  AlertTriangle,
  ChevronRight,
  Edit2,
  Tag,
  Printer,
  Loader2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  getItems,
  createItem,
  getItemImageUrl,
  type ItemModel,
  type ItemCategory,
  type ItemUnit,
} from '@/services/items'
import { formatCurrencyBRL, matchesSearch } from '@/lib/formatters'
import { useRealtime } from '@/hooks/use-realtime'
import { useModulePermission } from '@/hooks/use-module-permission'
import { ExportDataButton } from '@/components/ExportDataButton'
import { ImportDataModal } from '@/components/ImportDataModal'
import type { ExportColumn, ImportColumnDefinition } from '@/lib/exportUtils'
import { TablePagination } from '@/components/TablePagination'
import { printReport, type ReportPrintColumn } from '@/lib/reportPrint'
import { useToast } from '@/hooks/use-toast'
import { Checkbox } from '@/components/ui/checkbox'

export default function Itens() {
  const [items, setItems] = useState<ItemModel[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 20
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('Todos')
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()
  const { canAdd, canUpdate, canExport, canViewValues, isAdmin } = useModulePermission('itens')
  const { toast } = useToast()

  // [0.0.1431] Itens marcados para impressão (seleção manual na listagem)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [printing, setPrinting] = useState(false)

  const categories = ['Todos', 'Matéria-prima', 'Peça', 'Produto', 'Serviço', 'Outro']

  const fetchItems = async () => {
    try {
      // Busca sem query no backend e aplica filtro com tolerância a acentos e maiúsculas
      const data = await getItems(categoryFilter)
      if (search && search.trim()) {
        const filtered = data.filter((it) => {
          const hay = `${it.name || ''} ${it.category || ''} ${it.notes || ''} ${it.unit || ''}`
          return matchesSearch(hay, search)
        })
        setItems(filtered)
      } else {
        setItems(data)
      }
    } catch (err) {
      console.error('Erro ao buscar itens:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setCurrentPage(1)
    const timer = setTimeout(() => {
      fetchItems()
    }, 250)
    return () => clearTimeout(timer)
  }, [search, categoryFilter])

  useRealtime('items', () => fetchItems())

  const formatCurrency = (val?: number) => formatCurrencyBRL(val)

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  // [0.0.1431] Base da impressão: se o operador marcou itens, sai SÓ com eles;
  // senão, sai com o resultado atual da busca/filtro (não com o catálogo inteiro).
  const printBase = useMemo(
    () => (selectedIds.size > 0 ? items.filter((it) => selectedIds.has(it.id)) : items),
    [items, selectedIds],
  )

  const handlePrint = async () => {
    if (printBase.length === 0) {
      toast({
        title: 'Nada para imprimir',
        description: 'Ajuste a busca/filtro ou marque itens na lista.',
        variant: 'destructive',
      })
      return
    }
    setPrinting(true)
    try {
      const showPrices = canViewValues || isAdmin
      const columns: ReportPrintColumn<ItemModel>[] = [
        { header: 'NOME DO PRODUTO/SERVIÇO', value: (it) => it.name || '—', width: 260 },
        { header: 'CATEGORIA', value: (it) => it.category || 'Outro', width: 90 },
        { header: 'UN.', value: (it) => it.unit || 'un', width: 40 },
        {
          header: 'ESTOQUE',
          value: (it) => (it.category === 'Serviço' ? 'Sob demanda' : String(it.quantity ?? 0)),
          width: 70,
          align: 'right',
        },
        ...(showPrices
          ? [
              {
                header: 'PREÇO UNIT.',
                value: (it: ItemModel) => formatCurrencyBRL(it.price),
                width: 80,
                align: 'right' as const,
              },
            ]
          : []),
        { header: 'ESPECIFICAÇÕES / OBSERVAÇÕES', value: (it) => it.notes || '—', width: 200 },
        { header: 'DESENHO TÉC.', value: (it) => (it.technical_drawing ? 'Sim' : '—'), width: 50 },
      ]

      await printReport<ItemModel>({
        title: 'CATÁLOGO DE PRODUTOS E SERVIÇOS',
        subtitle:
          selectedIds.size > 0
            ? `SELEÇÃO MANUAL (${selectedIds.size} ITEM(NS))`
            : search.trim() || categoryFilter !== 'Todos'
              ? `FILTROS ATIVOS: ${[categoryFilter !== 'Todos' ? categoryFilter : null, search.trim() || null].filter(Boolean).join(' · ') || '—'}`
              : 'CATÁLOGO COMPLETO',
        filename: 'CATALOGO_PRODUTOS_SERVICOS_MRT_BUSMAR',
        rows: printBase,
        columns,
        rowKey: (it) => it.id,
        rowHtml: (it, colIndex) => {
          // Coluna 0 (nome) ganha a imagem do item ao lado da descrição
          if (colIndex !== 0) return null
          const url = getItemImageUrl(it)
          if (!url) return null
          return (
            `<div class="item-thumbwrap"><img class="item-thumb" src="${url}" alt="" />` +
            `<span class="cell">${(it.name || '—').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</span></div>`
          )
        },
        footerNote:
          'Imagem é exibida ao lado da descrição quando o item a possui; DESENHO TÉC. = o item tem desenho técnico anexado (abrir no cadastro do item).',
      })
      setSelectedIds(new Set())
    } catch (err: any) {
      console.error('Erro ao imprimir catálogo de itens:', err)
      toast({
        title: 'Erro ao imprimir',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setPrinting(false)
    }
  }

  const pageItems = items.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const pageSelectedCount = pageItems.filter((it) => selectedIds.has(it.id)).length
  const allPageSelected = pageItems.length > 0 && pageSelectedCount === pageItems.length

  const toggleSelectPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (allPageSelected) {
        pageItems.forEach((it) => next.delete(it.id))
      } else {
        pageItems.forEach((it) => next.add(it.id))
      }
      return next
    })
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Topo / Cabeçalho — Padrão Azul MRT Busmar (#2070A0) (Compacto) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-5 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40">
        <div>
          <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-white uppercase">
            Produtos e Serviços
          </h1>
          <p className="text-[11px] sm:text-xs text-white/90 mt-0.5 uppercase">
            Controle de estoque de matérias-primas (chapas, tubos), produtos e catálogo de serviços
            de corte & dobra.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(isAdmin || canExport) && (
            <ExportDataButton
              filename="CATALOGO_PRODUTOS_SERVICOS_MRT_BUSMAR"
              columns={[
                { header: 'NOME DO PRODUTO / SERVIÇO', key: 'name' },
                { header: 'CATEGORIA', key: 'category' },
                { header: 'UNIDADE', key: 'unit' },
                { header: 'QUANTIDADE EM ESTOQUE', key: 'quantity' },
                ...(canViewValues
                  ? [
                      {
                        header: 'PREÇO UNITÁRIO (R$)',
                        formatter: (it: ItemModel) => formatCurrencyBRL(it.price),
                      },
                    ]
                  : []),
                { header: 'ESPECIFICAÇÕES / OBSERVAÇÕES', key: 'notes' },
              ]}
              data={items}
              tooltipText="EXPORTAR PRODUTOS/SERVIÇOS (CSV / EXCEL)"
              headerAction
            />
          )}

          {(isAdmin || canExport) && (
            <ImportDataModal
              title="IMPORTAÇÃO DE PRODUTOS E SERVIÇOS"
              headerAction
              templateFilename="MODELO_IMPORTACAO_PRODUTOS_SERVICOS"
              columns={[
                {
                  key: 'name',
                  label: 'NOME DO PRODUTO OU SERVIÇO',
                  required: true,
                  example: 'CHAPA INOX 304 2MM',
                },
                {
                  key: 'category',
                  label: 'CATEGORIA (MATÉRIA-PRIMA, PEÇA, PRODUTO, SERVIÇO)',
                  example: 'Matéria-prima',
                },
                { key: 'unit', label: 'UNIDADE (UN, KG, M, M2)', example: 'KG' },
                { key: 'quantity', label: 'QUANTIDADE INICIAL', example: '100' },
                { key: 'price', label: 'PREÇO UNITÁRIO (R$)', example: '45.50' },
                {
                  key: 'notes',
                  label: 'OBSERVAÇÕES / ESPECIFICAÇÕES',
                  example: 'ESPESSURA 2MM ACABAMENTO ESCOVADO',
                },
              ]}
              examples={[
                {
                  name: 'CHAPA INOX 304 2MM',
                  category: 'Matéria-prima',
                  unit: 'KG',
                  quantity: '150',
                  price: '48.90',
                  notes: 'CHAPA AÇO INOXIDÁVEL',
                },
                {
                  name: 'CORTE LASER ALTA PRECISÃO',
                  category: 'Serviço',
                  unit: 'UN',
                  quantity: '0',
                  price: '120.00',
                  notes: 'SERVIÇO DE CORTE EM MESA CNC',
                },
              ]}
              onImport={async (rows) => {
                let imported = 0
                let failed = 0
                const errors: string[] = []
                for (const r of rows) {
                  try {
                    const priceNum = parseFloat((r.price || '0').replace(',', '.')) || 0
                    const qtyNum = parseFloat((r.quantity || '0').replace(',', '.')) || 0
                    const rawUnit = (r.unit || 'un').trim().toLowerCase()
                    const normalizedUnit: ItemUnit =
                      rawUnit === 'kg'
                        ? 'kg'
                        : rawUnit === 'm'
                          ? 'm'
                          : rawUnit === 'm²' || rawUnit === 'm2'
                            ? 'm²'
                            : rawUnit === 'pç' || rawUnit === 'pc'
                              ? 'pç'
                              : rawUnit === 'ml'
                                ? 'ml'
                                : 'un'
                    await createItem({
                      name: r.name.trim().toUpperCase(),
                      category: (r.category || 'Outro') as ItemCategory,
                      unit: normalizedUnit,
                      quantity: qtyNum,
                      price: priceNum,
                      notes: (r.notes || '').trim().toUpperCase(),
                    })
                    imported++
                  } catch (err: any) {
                    failed++
                    errors.push(`ITEM "${r.name}": ${err?.message || 'FALHA AO GRAVAR'}`)
                  }
                }
                return { imported, failed, errors }
              }}
              onSuccess={fetchItems}
              buttonTooltip="IMPORTAR PRODUTOS/SERVIÇOS (CSV / EXCEL)"
            />
          )}

          {(isAdmin || canAdd) && (
            <Link to="/itens/novo">
              <Button variant="outline" className={HEADER_BTN_CLASS} style={HEADER_BTN_STYLE}>
                <Plus className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                <span style={{ color: '#FFFFFF' }}>NOVO PRODUTO/SERVIÇO</span>
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Barra de Filtro e Busca — Padrão Azul MRT Busmar (Compacto) */}
      <div className="bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-3 sm:p-3.5 text-white shadow-[0_4px_18px_rgba(32,112,160,0.18)] border border-[#2070A0]/40 flex flex-col md:flex-row gap-3 justify-between items-center">
        <div className="flex items-center gap-2 w-full md:max-w-md">
          <Search className="h-4 w-4 text-white/80 shrink-0" />
          <Input
            type="text"
            placeholder="BUSCA COMPLETA: NOME DO PRODUTO/SERVIÇO OU OBSERVAÇÕES..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 p-0 text-sm placeholder:text-white/60 text-white uppercase bg-transparent"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="text-xs font-bold text-amber-200 hover:text-white uppercase"
            >
              LIMPAR
            </button>
          )}
        </div>

        {/* Abas / Pills de Categorias */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase transition-all whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-[#2070A0] text-white shadow-[0_2px_8px_rgba(0,0,0,0.25)]'
                  : 'bg-white text-[#0F172A] hover:bg-[#E5EFF6] hover:text-[#2070A0] border border-[#2070A0]'
              }`}
              style={
                categoryFilter === cat
                  ? { backgroundColor: '#2070A0', color: '#FFFFFF' }
                  : { backgroundColor: '#FFFFFF', color: '#0F172A', borderColor: '#2070A0' }
              }
            >
              {cat.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* [0.0.1431] Barra de SELEÇÃO + IMPRIMIR — imprime só o que foi filtrado/marcado */}
      <div className="bg-white rounded-2xl border border-[#D6E3EE] shadow-[0_4px_18px_rgba(32,112,160,0.06)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <label className="flex items-center gap-2 text-[11px] font-semibold uppercase text-[#1B5E86] cursor-pointer">
            <Checkbox
              checked={allPageSelected}
              onCheckedChange={toggleSelectPage}
              aria-label="Selecionar todos os itens desta página"
            />
            Selecionar página
          </label>
          {selectedIds.size > 0 && (
            <Badge className="bg-[#2070A0] hover:bg-[#2070A0] text-white text-[11px] font-bold uppercase rounded-full px-3">
              {selectedIds.size} selecionado(s)
            </Badge>
          )}
          {selectedIds.size > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
              className="h-7 px-2.5 rounded-lg text-[#C76A5A] hover:bg-[#FDF2F0] uppercase text-[11px] font-semibold"
            >
              Limpar seleção
            </Button>
          )}
          <span className="text-[11px] text-[#5A6D80] uppercase hidden lg:inline">
            {selectedIds.size > 0
              ? 'A impressão sai só com os itens marcados.'
              : 'Sem marcação: a impressão sai com o resultado da busca/filtro atual.'}
          </span>
        </div>
        <Button
          onClick={handlePrint}
          disabled={printing || printBase.length === 0}
          className="h-9 px-5 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-semibold uppercase flex items-center gap-2"
        >
          {printing ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Printer className="h-4 w-4" aria-hidden="true" />
          )}
          {printing
            ? 'GERANDO...'
            : selectedIds.size > 0
              ? `IMPRIMIR ${selectedIds.size} ITEM(NS) SELECIONADO(S)`
              : 'IMPRIMIR FILTRADOS'}
        </Button>
      </div>

      {/* Lista / Tabela de Itens */}
      <div className="bg-white rounded-3xl border border-[#D6E3EE] shadow-[0_4px_20px_rgba(32,112,160,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#2070A0] border-t-transparent mx-auto mb-2" />
            <p className="text-xs text-[#5A6D80]">Carregando catálogo...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center px-4">
            <Package className="h-10 w-10 text-[#8EABC0] mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#1B2A38]">
              Nenhum produto ou serviço encontrado
            </h3>
            <p className="text-xs text-[#5A6D80] max-w-sm mx-auto mt-1 mb-4">
              {search || categoryFilter !== 'Todos'
                ? 'Nenhum produto ou serviço corresponde aos filtros selecionados.'
                : 'Cadastre sua primeira chapa, tubo, produto ou serviço de corte & dobra.'}
            </p>
            <Link to="/itens/novo">
              <Button className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-semibold uppercase">
                + Cadastrar Primeiro Produto/Serviço
              </Button>
            </Link>
          </div>
        ) : (
          <>
            {/* Tabela Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#2070A0] text-white border-b border-[#2070A0]">
                    <th className="py-4 px-3 font-bold uppercase tracking-wider w-[36px]">
                      <Checkbox
                        checked={allPageSelected}
                        onCheckedChange={toggleSelectPage}
                        aria-label="Selecionar todos os itens desta página"
                        className="border-white data-[state=checked]:bg-white data-[state=checked]:text-[#2070A0]"
                      />
                    </th>
                    <th className="py-4 px-6 font-bold uppercase tracking-wider">
                      Nome do Produto/Serviço
                    </th>
                    <th className="py-4 px-4 font-bold uppercase tracking-wider">Categoria</th>
                    <th className="py-4 px-4 font-bold uppercase tracking-wider">Estoque Atual</th>
                    <th className="py-4 px-4 font-bold uppercase tracking-wider">Preço Unitário</th>
                    <th className="py-4 px-6 font-bold uppercase tracking-wider text-right">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EFF6]">
                  {pageItems.map((item) => {
                    const isOutOfStock = (item.quantity ?? 0) <= 0 && item.category !== 'Serviço'
                    const isSelected = selectedIds.has(item.id)
                    const itemImageUrl = getItemImageUrl(item)

                    return (
                      <tr
                        key={item.id}
                        onClick={() => navigate(`/itens/${item.id}`)}
                        className={`hover:bg-[#F2F7FA] transition-colors cursor-pointer group ${
                          isSelected ? 'bg-[#E5EFF6]' : ''
                        }`}
                      >
                        <td className="py-4 px-3 w-[36px]" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleSelected(item.id)}
                            aria-label={`Selecionar ${item.name || 'item'} para impressão`}
                          />
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            {itemImageUrl ? (
                              <img
                                src={itemImageUrl}
                                alt={`Imagem do produto/serviço ${item.name || ''}`}
                                width={36}
                                height={36}
                                className="h-9 w-9 rounded-xl object-cover border border-[#D6E3EE] bg-white shrink-0"
                              />
                            ) : (
                              <div className="h-9 w-9 rounded-xl bg-[#E5EFF6] text-[#2070A0] flex items-center justify-center font-bold text-xs shrink-0 border border-[#D6E3EE]">
                                <Tag className="h-4 w-4" />
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-[#1B2A38] group-hover:text-[#2070A0] transition-colors uppercase">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-[#5A6D80] line-clamp-1 uppercase">
                                {item.notes || 'Sem especificações'}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#E5EFF6] text-[#1B5E86] border border-[#D6E3EE] uppercase">
                            {item.category || 'Outro'}
                          </span>
                        </td>

                        <td className="py-4 px-4">
                          {item.category === 'Serviço' ? (
                            <span className="text-[#5A6D80] italic text-[11px] uppercase">
                              Sob demanda
                            </span>
                          ) : isOutOfStock ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FDF0EE] text-[#C76A5A] border border-[#F6C6C0] uppercase">
                              <AlertTriangle className="h-3 w-3" />
                              {item.quantity} {item.unit || 'un'} (Esgotado)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#E5EFF6] text-[#1B5E86] border border-[#D6E3EE] uppercase">
                              {item.quantity} {item.unit || 'un'}
                            </span>
                          )}
                        </td>

                        <td className="py-4 px-4 font-semibold text-[#1B2A38]">
                          {formatCurrency(item.price)}
                          {item.unit && item.category !== 'Serviço' && (
                            <span className="text-[11px] font-normal text-[#5A6D80]">
                              {' '}
                              / {item.unit}
                            </span>
                          )}
                        </td>

                        <td className="py-4 px-6 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/itens/${item.id}`)
                            }}
                            className="h-8 px-3 rounded-lg text-[#2070A0] hover:bg-[#E5EFF6] font-medium uppercase"
                          >
                            <Edit2 className="h-3.5 w-3.5 mr-1" />
                            {isAdmin || canUpdate ? 'Editar' : 'Visualizar'}
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Cards Mobile */}
            <div className="md:hidden divide-y divide-[#E5EFF6]">
              {pageItems.map((item) => {
                const isOutOfStock = (item.quantity ?? 0) <= 0 && item.category !== 'Serviço'
                const isSelected = selectedIds.has(item.id)
                const itemImageUrl = getItemImageUrl(item)

                return (
                  <div
                    key={item.id}
                    onClick={() => navigate(`/itens/${item.id}`)}
                    className={`p-4 hover:bg-[#F2F7FA] transition-colors cursor-pointer space-y-2.5 ${
                      isSelected ? 'bg-[#E5EFF6]' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className="flex items-start gap-2 min-w-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleSelected(item.id)}
                          aria-label={`Selecionar ${item.name || 'item'} para impressão`}
                          className="mt-0.5"
                        />
                        {itemImageUrl && (
                          <img
                            src={itemImageUrl}
                            alt={`Imagem do produto/serviço ${item.name || ''}`}
                            width={36}
                            height={36}
                            className="h-9 w-9 rounded-lg object-cover border border-[#D6E3EE] bg-white shrink-0"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-sm text-[#1B2A38] uppercase">
                          {item.name}
                        </h3>
                        <p className="text-xs text-[#5A6D80] uppercase">
                          {item.category || 'Outro'}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-[#2070A0] shrink-0 mt-1" />
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <div>
                        {item.category === 'Serviço' ? (
                          <span className="text-[#5A6D80] italic text-[11px] uppercase">
                            Serviço / sob demanda
                          </span>
                        ) : isOutOfStock ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FDF0EE] text-[#C76A5A] uppercase">
                            Estoque 00 {item.unit}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E5EFF6] text-[#1B5E86] uppercase">
                            {item.quantity} {item.unit}
                          </span>
                        )}
                      </div>

                      <span className="font-semibold text-sm text-[#1B2A38]">
                        {formatCurrency(item.price)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
            <TablePagination
              currentPage={currentPage}
              totalPages={Math.max(1, Math.ceil(items.length / pageSize))}
              totalItems={items.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </div>
    </div>
  )
}
