import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Layers,
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  Filter,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Loader2,
} from 'lucide-react'
import {
  getCostCategories,
  createCostCategory,
  updateCostCategory,
  deleteCostCategory,
  DEFAULT_COST_CATEGORIES,
  type CostCategoryModel,
} from '@/services/costCategories'
import { matchesSearch } from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useModulePermission } from '@/hooks/use-module-permission'
import { useToast } from '@/hooks/use-toast'
import { TablePagination } from '@/components/TablePagination'

interface FormErrors {
  name?: string
  description?: string
}

export default function TipoCategoriaCusto() {
  const navigate = useNavigate()
  const { canAdd, canUpdate, canEdit, canDelete, isAdmin } =
    useModulePermission('tipo-categoria-custo')
  const canModify = canUpdate || canEdit || isAdmin
  const canRemove = canDelete || isAdmin
  const { toast } = useToast()

  const [categories, setCategories] = useState<CostCategoryModel[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 20
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'ATIVO' | 'INATIVO'>('TODOS')

  // Formulário em modal com cards de seções + validação por campo
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<CostCategoryModel | null>(null)
  const [formName, setFormName] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formActive, setFormActive] = useState(true)
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)

  // Exclusão com confirmação
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [toDelete, setToDelete] = useState<CostCategoryModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async () => {
    setLoading(true)
    try {
      const data = await getCostCategories()
      setCategories(data)
    } catch (err) {
      console.error('Erro ao carregar tipos de categoria de custo:', err)
      toast({
        title: 'ERRO AO CARREGAR',
        description: 'NÃO FOI POSSÍVEL CARREGAR OS TIPOS DE CATEGORIA DE CUSTO.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    setCurrentPage(1)
  }, [search, statusFilter])

  const filtered = useMemo(() => {
    return categories.filter((cat) => {
      if (statusFilter !== 'TODOS') {
        const catStatus = cat.active ? 'ATIVO' : 'INATIVO'
        if (catStatus !== statusFilter) return false
      }
      if (!search.trim()) return true
      const haystack = `${cat.name || ''} ${cat.description || ''}`
      return matchesSearch(haystack, search)
    })
  }, [categories, search, statusFilter])

  const validateField = (field: 'name' | 'description', value: string): string | undefined => {
    const v = value.trim()
    if (field === 'name') {
      if (!v) return 'NOME DA CATEGORIA É OBRIGATÓRIO.'
      if (v.length < 2) return 'INFORME UM NOME COM PELO MENOS 2 CARACTERES.'
      const duplicated = categories.some(
        (c) => c.name.trim().toUpperCase() === v.toUpperCase() && c.id !== editing?.id,
      )
      if (duplicated) return 'JÁ EXISTE UMA CATEGORIA COM ESTE NOME.'
    }
    return undefined
  }

  const handleFieldBlur = (field: 'name' | 'description', value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }))
    const err = validateField(field, value)
    setFormErrors((prev) => ({ ...prev, [field]: err }))
  }

  const validateAll = (): boolean => {
    const errors: FormErrors = {
      name: validateField('name', formName),
      description: validateField('description', formDescription),
    }
    setFormErrors(errors)
    setTouched({ name: true, description: true })
    return !errors.name && !errors.description
  }

  const openNewModal = () => {
    setEditing(null)
    setFormName('')
    setFormDescription('')
    setFormActive(true)
    setFormErrors({})
    setTouched({})
    setModalOpen(true)
  }

  const openEditModal = (cat: CostCategoryModel) => {
    setEditing(cat)
    setFormName(cat.name || '')
    setFormDescription(cat.description || '')
    setFormActive(cat.active !== false)
    setFormErrors({})
    setTouched({})
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateAll()) {
      toast({
        title: 'CAMPOS OBRIGATÓRIOS',
        description: 'CORRIJA OS CAMPOS DESTACADOS ANTES DE SALVAR.',
        variant: 'destructive',
      })
      return
    }
    setSaving(true)
    try {
      const payload = {
        name: formName.trim().toUpperCase(),
        description: formDescription.trim().toUpperCase(),
        active: formActive,
      }
      if (editing) {
        await updateCostCategory(editing.id, payload)
        toast({
          title: 'CATEGORIA ATUALIZADA',
          description: `TIPO DE CATEGORIA "${payload.name}" SALVO COM SUCESSO.`,
        })
      } else {
        await createCostCategory(payload)
        toast({
          title: 'CATEGORIA CRIADA',
          description: `TIPO DE CATEGORIA "${payload.name}" CADASTRADO COM SUCESSO.`,
        })
      }
      setModalOpen(false)
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO SALVAR',
        description: err?.message || 'FALHA AO SALVAR O TIPO DE CATEGORIA DE CUSTO.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = (cat: CostCategoryModel) => {
    if (!canRemove) {
      toast({
        title: 'PERMISSÃO NEGADA',
        description: 'VOCÊ NÃO TEM PERMISSÃO PARA EXCLUIR TIPOS DE CATEGORIA DE CUSTO.',
        variant: 'destructive',
      })
      return
    }
    setToDelete(cat)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await deleteCostCategory(toDelete.id)
      toast({
        title: 'CATEGORIA EXCLUÍDA',
        description: `O TIPO DE CATEGORIA "${toDelete.name}" FOI REMOVIDO.`,
      })
      setDeleteModalOpen(false)
      setToDelete(null)
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO EXCLUIR',
        description: err?.message || 'NÃO FOI POSSÍVEL EXCLUIR A CATEGORIA.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const toggleActive = async (cat: CostCategoryModel) => {
    try {
      await updateCostCategory(cat.id, {
        name: cat.name || '',
        description: cat.description || '',
        active: !cat.active,
        sort_index: cat.sort_index,
      })
      toast({
        title: cat.active ? 'CATEGORIA DESATIVADA' : 'CATEGORIA ATIVADA',
        description: `"${cat.name}" AGORA ESTÁ ${cat.active ? 'INATIVA' : 'ATIVA'}.`,
      })
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO ATUALIZAR STATUS',
        description: err?.message || 'FALHA AO ALTERAR O STATUS DA CATEGORIA.',
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-[1600px] mx-auto animate-in fade-in-50 duration-200">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => navigate('/painel')}
            className="h-9 w-9 rounded-xl text-slate-500 hover:text-[#2070A0] hover:bg-[#2070A0]/10 shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="h-12 w-12 rounded-2xl bg-[#2070A0] text-white flex items-center justify-center shadow-sm">
            <Layers className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-serif italic font-bold text-2xl text-slate-800 dark:text-slate-100 uppercase tracking-tight">
              TIPO CATEGORIA DE CUSTO
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 uppercase">
              CADASTRO DAS CATEGORIAS USADAS NAS CONTAS A PAGAR DO FINANCEIRO
            </p>
          </div>
        </div>

        {(canAdd || isAdmin) && (
          <Button
            type="button"
            onClick={openNewModal}
            className="rounded-xl bg-[#2070A0] hover:bg-[#185b84] text-white font-bold uppercase text-xs h-10 px-4 shadow-sm flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            <span>+ NOVA CATEGORIA</span>
          </Button>
        )}
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* BUSCA COMPLETA — primeiro controle à esquerda */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value.toUpperCase())}
              placeholder="BUSCA COMPLETA: NOME DA CATEGORIA, DESCRIÇÃO..."
              className="pl-10 h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs font-semibold uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filtro de Status com Badges Sólidos */}
            <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 shrink-0">
              <span className="text-[10px] font-bold text-slate-500 px-1.5 uppercase flex items-center gap-1">
                <Filter className="h-3 w-3" />
                STATUS:
              </span>
              {(['TODOS', 'ATIVO', 'INATIVO'] as const).map((st) => {
                const isSelected = statusFilter === st
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase transition-all cursor-pointer ${
                      isSelected
                        ? st === 'ATIVO'
                          ? 'bg-[#2E7D32] text-white shadow-xs'
                          : st === 'INATIVO'
                            ? 'bg-[#C62828] text-white shadow-xs'
                            : 'bg-[#2070A0] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {st}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Lista / Tabela */}
      <div className="bg-white dark:bg-[#1E261B] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629] shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-[#6E7A68] dark:text-[#9AAB96] text-xs uppercase font-semibold flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            CARREGANDO CATEGORIAS...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Layers className="h-10 w-10 text-[#8FB887] mx-auto opacity-50" />
            <p className="font-bold text-sm text-[#22301E] dark:text-[#E2ECE0] uppercase">
              NENHUM TIPO DE CATEGORIA ENCONTRADO
            </p>
            <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] uppercase">
              {search
                ? 'TENTE AJUSTAR OS TERMOS DA SUA BUSCA'
                : 'CLIQUE EM "+ NOVA CATEGORIA" PARA CADASTRAR A PRIMEIRA'}
            </p>
          </div>
        ) : (
          <>
            {/* Tabela Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase font-bold text-[11px]">
                    <th className="py-2.5 px-4">CATEGORIA</th>
                    <th className="py-2.5 px-4">DESCRIÇÃO</th>
                    <th className="py-2.5 px-4 text-center">STATUS</th>
                    <th className="py-2.5 px-6 text-right">AÇÕES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F5EE] dark:divide-[#242E20]">
                  {filtered
                    .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                    .map((cat) => {
                      const isAtivo = cat.active !== false
                      return (
                        <tr
                          key={cat.id}
                          className="hover:bg-[#F9FCF8] dark:hover:bg-[#222B20] transition-colors group"
                        >
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 rounded-lg bg-[#2070A0]/10 text-[#2070A0] flex items-center justify-center shrink-0 border border-[#2070A0]/20">
                                <Layers className="h-3.5 w-3.5" />
                              </div>
                              <p className="font-bold text-slate-800 dark:text-slate-100 uppercase truncate">
                                {cat.name}
                              </p>
                            </div>
                          </td>
                          <td className="py-2.5 px-4 max-w-[420px]">
                            {cat.description ? (
                              <p
                                className="text-xs text-slate-600 dark:text-slate-300 uppercase truncate"
                                title={cat.description}
                              >
                                {cat.description}
                              </p>
                            ) : (
                              <span className="text-slate-400 text-[11px]">-</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                                isAtivo
                                  ? 'bg-[#2E7D32] text-white shadow-2xs'
                                  : 'bg-[#C62828] text-white shadow-2xs'
                              }`}
                            >
                              {isAtivo ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <XCircle className="h-3 w-3" />
                              )}
                              {isAtivo ? 'ATIVO' : 'INATIVO'}
                            </span>
                          </td>
                          <td className="py-2.5 px-6 text-right">
                            <TooltipProvider delayDuration={200}>
                              <div className="flex items-center justify-end gap-1">
                                {canModify && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => toggleActive(cat)}
                                        className={`h-8 w-8 rounded-lg ${
                                          isAtivo
                                            ? 'text-[#C62828] hover:bg-[#C62828]/10'
                                            : 'text-[#2E7D32] hover:bg-[#2E7D32]/10'
                                        }`}
                                      >
                                        {isAtivo ? (
                                          <XCircle className="h-4 w-4" />
                                        ) : (
                                          <CheckCircle2 className="h-4 w-4" />
                                        )}
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent className="text-[10px] font-bold uppercase">
                                      {isAtivo ? 'DESATIVAR' : 'ATIVAR'}
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => openEditModal(cat)}
                                      className="h-8 w-8 rounded-lg text-[#2070A0] hover:bg-[#2070A0]/10"
                                    >
                                      <Edit2 className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent className="text-[10px] font-bold uppercase">
                                    {canModify ? 'EDITAR' : 'VISUALIZAR'}
                                  </TooltipContent>
                                </Tooltip>
                                {canRemove && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => confirmDelete(cat)}
                                        className="h-8 w-8 rounded-lg text-[#C62828] hover:bg-[#C62828]/10"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent className="text-[10px] font-bold uppercase">
                                      EXCLUIR
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                            </TooltipProvider>
                          </td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>

            {/* Versão Cards Mobile */}
            <div className="md:hidden divide-y divide-[#F0F5EE] dark:divide-[#242E20]">
              {filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((cat) => {
                const isAtivo = cat.active !== false
                return (
                  <div key={cat.id} className="p-4 space-y-2" onClick={() => openEditModal(cat)}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-bold text-sm text-[#22301E] dark:text-[#E2ECE0] uppercase truncate">
                            {cat.name}
                          </h3>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                              isAtivo ? 'bg-[#2E7D32] text-white' : 'bg-[#C62828] text-white'
                            }`}
                          >
                            {isAtivo ? 'ATIVO' : 'INATIVO'}
                          </span>
                        </div>
                        {cat.description && (
                          <p className="text-xs text-slate-500 uppercase mt-0.5 line-clamp-2">
                            {cat.description}
                          </p>
                        )}
                      </div>
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(cat)}
                          className="h-8 w-8 rounded-lg text-[#2070A0]"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {canRemove && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => confirmDelete(cat)}
                            className="h-8 w-8 rounded-lg text-[#C62828]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
            <TablePagination
              currentPage={currentPage}
              totalPages={Math.max(1, Math.ceil(filtered.length / pageSize))}
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </div>

      {/* Modal Criar/Editar — cards de seções com validação por campo */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto rounded-2xl p-0">
          <form onSubmit={handleSave}>
            <DialogHeader className="px-6 pt-6 pb-4 border-b border-slate-100 dark:border-slate-800">
              <DialogTitle className="font-serif italic text-xl uppercase text-[#22301E] dark:text-[#E2ECE0]">
                {editing ? 'EDITAR TIPO DE CATEGORIA' : 'NOVO TIPO DE CATEGORIA DE CUSTO'}
              </DialogTitle>
              <DialogDescription className="text-xs uppercase">
                AS CATEGORIAS CADASTRADAS AQUI APARECEM NO SELETOR DE CATEGORIA DAS CONTAS A PAGAR
                DO FINANCEIRO.
              </DialogDescription>
            </DialogHeader>

            <div className="px-6 py-4 space-y-4">
              {/* Card 1. IDENTIFICAÇÃO */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="bg-[#2070A0] px-4 py-2">
                  <p className="text-xs font-black uppercase text-white">1. IDENTIFICAÇÃO</p>
                </div>
                <div className="p-4 space-y-3 bg-white dark:bg-slate-950">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300">
                      NOME DA CATEGORIA <span className="text-[#C62828]">*</span>
                    </Label>
                    <Input
                      value={formName}
                      onChange={(e) => {
                        setFormName(e.target.value.toUpperCase())
                        if (touched.name) {
                          setFormErrors((prev) => ({
                            ...prev,
                            name: validateField('name', e.target.value),
                          }))
                        }
                      }}
                      onBlur={(e) => handleFieldBlur('name', e.target.value)}
                      placeholder="EX.: CUSTOS FIXOS"
                      className={`h-9 rounded-lg text-xs font-semibold uppercase ${
                        touched.name && formErrors.name
                          ? 'border-[#C62828] focus:ring-[#C62828]'
                          : 'border-slate-200 dark:border-slate-800 focus:ring-[#2070A0]'
                      }`}
                    />
                    {touched.name && formErrors.name && (
                      <p className="text-[10px] font-bold text-[#C62828] uppercase">
                        {formErrors.name}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300">
                      DESCRIÇÃO
                    </Label>
                    <Textarea
                      value={formDescription}
                      onChange={(e) => {
                        setFormDescription(e.target.value.toUpperCase())
                        if (touched.description) {
                          setFormErrors((prev) => ({
                            ...prev,
                            description: validateField('description', e.target.value),
                          }))
                        }
                      }}
                      onBlur={(e) => handleFieldBlur('description', e.target.value)}
                      placeholder="DESCRIÇÃO / OBSERVAÇÕES SOBRE A CATEGORIA"
                      rows={2}
                      className="rounded-lg text-xs font-semibold uppercase border-slate-200 dark:border-slate-800 focus:ring-[#2070A0]"
                    />
                  </div>
                </div>
              </div>

              {/* Card 2. STATUS */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="bg-[#2070A0] px-4 py-2">
                  <p className="text-xs font-black uppercase text-white">2. STATUS</p>
                </div>
                <div className="p-4 bg-white dark:bg-slate-950 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-700 dark:text-slate-200">
                      CATEGORIA ATIVA
                    </p>
                    <p className="text-[10px] text-slate-500 uppercase">
                      CATEGORIAS INATIVAS NÃO APARECEM NO FINANCEIRO
                    </p>
                  </div>
                  <Switch checked={formActive} onCheckedChange={setFormActive} />
                </div>
              </div>
            </div>

            <DialogFooter className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="rounded-xl text-xs font-bold uppercase h-9"
              >
                CANCELAR
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#2070A0] hover:bg-[#185b84] text-white text-xs font-bold uppercase h-9 flex items-center gap-2"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editing ? 'SALVAR ALTERAÇÕES' : 'CADASTRAR CATEGORIA'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="sm:max-w-[440px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-lg uppercase text-[#C62828]">
              EXCLUIR TIPO DE CATEGORIA
            </DialogTitle>
            <DialogDescription className="text-xs uppercase">
              DESEJA REALMENTE EXCLUIR A CATEGORIA "{toDelete?.name}"? ESTA AÇÃO NÃO PODE SER
              DESFEITA.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-xl text-xs font-bold uppercase h-9"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="rounded-xl bg-[#C62828] hover:bg-[#a02020] text-white text-xs font-bold uppercase h-9 flex items-center gap-2"
            >
              {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              EXCLUIR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
