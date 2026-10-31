import { useState, useEffect } from 'react'
import {
  Wrench,
  Plus,
  Search,
  Trash2,
  Edit2,
  Layers,
  ArrowUpDown,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  getProductionTypes,
  createProductionType,
  updateProductionType,
  deleteProductionType,
  type ProductionTypeModel,
} from '@/services/productionTypes'
import { useToast } from '@/hooks/use-toast'
import { useModulePermission } from '@/hooks/use-module-permission'

export default function TiposProducao() {
  const { toast } = useToast()
  const { canAdd, canUpdate, canDelete, canEdit, canSave, isAdmin } =
    useModulePermission('tipos_producao')

  // Se o cargo não tiver permissão de editar/salvar e não for admin, fica em modo somente leitura
  const isReadOnly = !isAdmin && (!canEdit || !canSave)
  const isAllowedToCreate = isAdmin || (canAdd && canEdit && canSave)
  const isAllowedToEdit = isAdmin || (canUpdate && canEdit && canSave)
  const isAllowedToDelete = isAdmin || canDelete

  const [items, setItems] = useState<ProductionTypeModel[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Modal formulário
  const [formOpen, setFormOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ProductionTypeModel | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [order, setOrder] = useState('1')
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  // Modal exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<ProductionTypeModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async (query = '') => {
    try {
      setLoading(true)
      const data = await getProductionTypes(query)
      setItems(data)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível buscar os tipos de produção.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData(search)
  }, [search])

  const openCreateModal = () => {
    setEditingItem(null)
    setName('')
    setDescription('')
    setOrder(String((items.length || 0) + 1))
    setErrors({})
    setFormOpen(true)
  }

  const openEditModal = (item: ProductionTypeModel) => {
    setEditingItem(item)
    setName(item.name || '')
    setDescription(item.description || '')
    setOrder(item.order ? String(item.order) : '1')
    setErrors({})
    setFormOpen(true)
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'Nome do tipo de serviço é obrigatório.'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isReadOnly) {
      toast({
        title: 'MODO SOMENTE LEITURA',
        description: 'SEU CARGO NÃO POSSUI PERMISSÃO PARA GRAVAR NESTE MÓDULO.',
        variant: 'destructive',
      })
      return
    }
    if (!validate()) return

    setSaving(true)
    const ordNum = parseInt(order, 10) || 1
    const payload = {
      name: name.trim(),
      description: description.trim(),
      order: ordNum,
    }

    try {
      if (editingItem) {
        await updateProductionType(editingItem.id, payload)
        toast({
          title: 'Tipo de serviço atualizado',
          description: `"${payload.name}" foi alterado com sucesso.`,
        })
      } else {
        await createProductionType(payload)
        toast({
          title: 'Tipo de serviço cadastrado',
          description: `"${payload.name}" foi adicionado com sucesso.`,
        })
      }
      setFormOpen(false)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao salvar o tipo de serviço.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = (item: ProductionTypeModel) => {
    setItemToDelete(item)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!itemToDelete) return
    if (!isAllowedToDelete) {
      toast({
        title: 'MODO SOMENTE LEITURA',
        description: 'SEU CARGO NÃO POSSUI PERMISSÃO PARA EXCLUIR REGISTROS.',
        variant: 'destructive',
      })
      return
    }
    setDeleting(true)
    try {
      await deleteProductionType(itemToDelete.id)
      toast({
        title: 'Tipo de serviço excluído',
        description: `"${itemToDelete.name}" foi removido do cadastro.`,
      })
      setDeleteModalOpen(false)
      setItemToDelete(null)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível remover o tipo de serviço.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(32,112,160,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2070A0]">
            <Wrench className="h-4 w-4" />
            Engenharia & Fábrica
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1 uppercase">
            TIPOS DE SERVIÇO
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl uppercase">
            GERENCIE OS PROCESSOS FABRIS E SERVIÇOS EXECUTADOS PELA MRT BUSMAR (CORTE A LASER,
            PLASMA, HIDROJATO, GUILHOTINA, DOBRA DE CHAPA, DOBRA DE TUBO, CALANDRA, CALHAS E RUFOS,
            SOLDA LASER, SOLDA TIG, SOLDA MAG...). ESTA LISTA ALIMENTA A SELEÇÃO DE TIPO DE SERVIÇO
            NAS PROPOSTAS DE SERVIÇO (PS).
          </p>
        </div>

        {isAllowedToCreate && (
          <Button
            onClick={openCreateModal}
            className="h-11 px-5 rounded-2xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-bold uppercase shadow-[0_4px_14px_rgba(32,112,160,0.25)] flex items-center gap-2 self-start sm:self-auto shrink-0"
          >
            <Plus className="h-4 w-4" />
            NOVO TIPO DE SERVIÇO
          </Button>
        )}
      </div>

      {/* AVISO DE MODO SOMENTE LEITURA */}
      {isReadOnly && (
        <div className="p-3.5 rounded-2xl bg-[#FFF9E6] border border-[#FFE082] text-xs font-bold text-[#7A5800] flex items-center gap-2 uppercase">
          <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0" />
          <span>
            MODO SOMENTE LEITURA — SEU CARGO POSSUI APENAS PERMISSÃO DE VISUALIZAÇÃO NESTE MÓDULO.
          </span>
        </div>
      )}

      {/* Barra de Filtro / Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex items-center gap-3">
        <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
        <Input
          type="text"
          placeholder="Buscar tipo de serviço ou processo fabril..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border-none shadow-none focus-visible:ring-0 text-xs sm:text-sm h-9 p-0 bg-transparent"
        />
        {search && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSearch('')}
            className="text-xs text-[#6E7A68] hover:text-[#22301E] h-7 px-2"
          >
            Limpar
          </Button>
        )}
      </div>

      {/* Listagem */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
          <p className="text-xs text-[#6E7A68]">Carregando tipos de serviço...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#DCE8D6]">
          <Layers className="h-12 w-12 text-[#8FB887] mx-auto mb-3" />
          <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
            Nenhum tipo de serviço cadastrado
          </h3>
          <p className="text-xs text-[#6E7A68] mt-1 mb-4 max-w-md mx-auto">
            {search
              ? 'Nenhum resultado corresponde à busca.'
              : 'Cadastre os serviços fabris realizados na planta do Rio de Janeiro.'}
          </p>
          <Button
            onClick={openCreateModal}
            className="h-10 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Cadastrar Tipo de Serviço
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((it) => (
            <div
              key={it.id}
              className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(91,140,81,0.04)] hover:shadow-[0_6px_22px_rgba(91,140,81,0.08)] transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-3 pb-3 border-b border-[#EDF4E9]">
                  <div className="h-11 w-11 rounded-2xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center font-bold text-sm border border-[#8FB887]/40 shrink-0">
                    <Wrench className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-sm text-[#22301E] truncate">{it.name}</h3>
                    <p className="text-[11px] text-[#6E7A68] flex items-center gap-1">
                      <ArrowUpDown className="h-3 w-3 text-[#8FB887]" /> Ordem: #{it.order || 1}
                    </p>
                  </div>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-xl bg-[#F4F8F2] text-[#3F6B37] text-[10px] font-bold border border-[#DCE8D6] shrink-0">
                    <CheckCircle2 className="h-3 w-3 mr-1 text-[#5B8C51]" /> Ativo
                  </span>
                </div>

                <div className="py-3 text-xs text-[#4A5545] min-h-[50px]">
                  {it.description ? (
                    <p className="text-[11px] text-[#6E7A68] line-clamp-2">{it.description}</p>
                  ) : (
                    <p className="text-[11px] text-[#6E7A68] italic">
                      Disponível para seleção nas propostas de serviço.
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#EDF4E9] flex items-center justify-end gap-2">
                {isAllowedToEdit && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEditModal(it)}
                    className="h-8 px-2.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-bold uppercase flex items-center gap-1.5"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    EDITAR
                  </Button>
                )}
                {isAllowedToDelete && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => confirmDelete(it)}
                    className="h-8 px-2.5 rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-xs font-bold uppercase flex items-center gap-1.5"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    EXCLUIR
                  </Button>
                )}
                {!isAllowedToEdit && !isAllowedToDelete && (
                  <span className="text-[11px] font-bold text-[#6E7A68] uppercase">
                    MODO SOMENTE LEITURA
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Formulário (Cadastrar / Editar) */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <form onSubmit={handleSubmit}>
            <fieldset disabled={isReadOnly} className="contents">
              <DialogHeader>
                <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
                  {editingItem ? 'EDITAR TIPO DE SERVIÇO' : 'NOVO TIPO DE SERVIÇO'}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68] uppercase">
                  INFORME O NOME DO PROCESSO E A DESCRIÇÃO QUE APARECERÁ NOS MENUS DE SELEÇÃO.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="prodName"
                    className="text-xs font-semibold text-[#22301E] uppercase"
                  >
                    NOME DO TIPO DE SERVIÇO *
                  </Label>
                  <Input
                    id="prodName"
                    type="text"
                    placeholder="EX.: CORTE A LASER, GUILHOTINA, CALANDRA..."
                    value={name}
                    onChange={(e) => setName(e.target.value.toUpperCase())}
                    className={`h-11 rounded-xl border-[#DCE8D6] uppercase ${
                      errors.name ? 'border-[#C76A5A]' : ''
                    }`}
                    autoFocus
                  />
                  {errors.name && (
                    <p className="text-[11px] text-[#C76A5A] font-medium uppercase">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="prodOrder"
                    className="text-xs font-semibold text-[#22301E] uppercase"
                  >
                    ORDEM DE EXIBIÇÃO
                  </Label>
                  <Input
                    id="prodOrder"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="0"
                    value={order}
                    onChange={(e) => setOrder(e.target.value)}
                    className="h-11 rounded-xl border-[#DCE8D6] font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="prodDesc"
                    className="text-xs font-semibold text-[#22301E] uppercase"
                  >
                    DESCRIÇÃO / OBSERVAÇÕES TÉCNICAS
                  </Label>
                  <Textarea
                    id="prodDesc"
                    rows={3}
                    placeholder="INFORMAÇÕES SOBRE MAQUINÁRIO, CAPACIDADES DE ESPESSURA..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value.toUpperCase())}
                    className="rounded-xl border-[#DCE8D6] text-xs uppercase"
                  />
                </div>
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border-[#DCE8D6] uppercase text-xs"
                >
                  CANCELAR
                </Button>
                {!isReadOnly && (
                  <Button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white uppercase text-xs font-bold"
                  >
                    {saving ? 'SALVANDO...' : editingItem ? 'SALVAR ALTERAÇÕES' : 'CADASTRAR'}
                  </Button>
                )}
              </DialogFooter>
            </fieldset>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Excluir Tipo de Serviço?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2">
              Tem certeza que deseja remover <strong>"{itemToDelete?.name}"</strong>? As propostas
              que já utilizam este tipo de serviço continuarão com o texto gravado.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white"
            >
              {deleting ? 'Excluindo...' : 'Sim, Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
