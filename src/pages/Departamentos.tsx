import { useState, useEffect } from 'react'
import { Building2, Plus, Search, Trash2, Edit2, Users2, Layers, FolderTree } from 'lucide-react'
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
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  type DepartmentModel,
} from '@/services/departments'
import { useToast } from '@/hooks/use-toast'

export default function Departamentos() {
  const { toast } = useToast()
  const [departments, setDepartments] = useState<DepartmentModel[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Modal de criação / edição
  const [formOpen, setFormOpen] = useState(false)
  const [editingDept, setEditingDept] = useState<DepartmentModel | null>(null)
  const [saving, setSaving] = useState(false)

  // Campos do formulário
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({})

  // Modal de exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deptToDelete, setDeptToDelete] = useState<DepartmentModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async (query = '') => {
    try {
      setLoading(true)
      const data = await getDepartments(query)
      setDepartments(data)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível buscar a lista de departamentos.',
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
    setEditingDept(null)
    setName('')
    setDescription('')
    setFormErrors({})
    setFormOpen(true)
  }

  const openEditModal = (dept: DepartmentModel) => {
    setEditingDept(dept)
    setName(dept.name || '')
    setDescription(dept.description || '')
    setFormErrors({})
    setFormOpen(true)
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'Nome do departamento é obrigatório.'
    }
    setFormErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setSaving(true)
    const payload = {
      name: name.trim(),
      description: description.trim(),
    }

    try {
      if (editingDept) {
        await updateDepartment(editingDept.id, payload)
        toast({
          title: 'Departamento atualizado',
          description: `O departamento "${payload.name}" foi alterado com sucesso.`,
        })
      } else {
        await createDepartment(payload)
        toast({
          title: 'Departamento cadastrado',
          description: `O departamento "${payload.name}" foi adicionado.`,
        })
      }
      setFormOpen(false)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao salvar departamento.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = (dept: DepartmentModel) => {
    setDeptToDelete(dept)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!deptToDelete) return
    setDeleting(true)
    try {
      await deleteDepartment(deptToDelete.id)
      toast({
        title: 'Departamento excluído',
        description: `O departamento "${deptToDelete.name}" foi removido com sucesso.`,
      })
      setDeleteModalOpen(false)
      setDeptToDelete(null)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível remover o departamento.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5B8C51]">
            <FolderTree className="h-4 w-4" />
            Estrutura Organizacional MRT Busmar
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            Departamentos
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Cadastre e gerencie os departamentos da empresa para organizar colaboradores,
            responsabilidades e fluxos operacionais (Comercial, Financeiro, Produção, etc.).
          </p>
        </div>

        <Button
          onClick={openCreateModal}
          className="h-11 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2 self-start sm:self-auto shrink-0"
        >
          <Plus className="h-4 w-4" />
          Novo Departamento
        </Button>
      </div>

      {/* Barra de Filtro / Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex items-center gap-3">
        <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
        <Input
          type="text"
          placeholder="Buscar departamento por nome ou descrição..."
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
          <p className="text-xs text-[#6E7A68]">Carregando departamentos...</p>
        </div>
      ) : departments.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#DCE8D6]">
          <Layers className="h-12 w-12 text-[#8FB887] mx-auto mb-3" />
          <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
            Nenhum departamento encontrado
          </h3>
          <p className="text-xs text-[#6E7A68] mt-1 mb-4 max-w-md mx-auto">
            {search
              ? 'Nenhum departamento corresponde aos termos de busca informados.'
              : 'Cadastre departamentos como Comercial, Financeiro e Produção para vincular aos colaboradores.'}
          </p>
          <Button
            onClick={openCreateModal}
            className="h-10 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Cadastrar Departamento
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((dept) => (
            <div
              key={dept.id}
              className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(91,140,81,0.04)] hover:shadow-[0_6px_22px_rgba(91,140,81,0.08)] transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-3 pb-3 border-b border-[#EDF4E9]">
                  <div className="h-11 w-11 rounded-2xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center font-bold text-lg border border-[#8FB887]/40 shrink-0">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm text-[#22301E] truncate">{dept.name}</h3>
                    <p className="text-[11px] text-[#6E7A68]">MRT Busmar</p>
                  </div>
                </div>

                <div className="py-3 text-xs text-[#4A5545] min-h-[48px]">
                  {dept.description ? (
                    <p className="line-clamp-3 leading-relaxed">{dept.description}</p>
                  ) : (
                    <p className="text-[#8B9884] italic">Sem descrição informada.</p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#EDF4E9] flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openEditModal(dept)}
                  className="h-8 px-2.5 rounded-xl border-[#DCE8D6] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Editar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => confirmDelete(dept)}
                  className="h-8 px-2.5 rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Excluir
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Formulário (Criar / Editar) */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                {editingDept ? 'Editar Departamento' : 'Novo Departamento'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                Informe o nome e a descrição do departamento da empresa.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="deptName" className="text-xs font-semibold text-[#22301E]">
                  Nome do Departamento *
                </Label>
                <Input
                  id="deptName"
                  type="text"
                  placeholder="Ex.: Comercial, Financeiro, Produção..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`h-11 rounded-xl border-[#DCE8D6] ${
                    formErrors.name ? 'border-[#C76A5A]' : ''
                  }`}
                  autoFocus
                />
                {formErrors.name && (
                  <p className="text-[11px] text-[#C76A5A] font-medium">{formErrors.name}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="deptDesc" className="text-xs font-semibold text-[#22301E]">
                  Descrição / Atribuições (Opcional)
                </Label>
                <Textarea
                  id="deptDesc"
                  rows={3}
                  placeholder="Ex.: Responsável pelo atendimento comercial, cálculo de orçamentos de corte/dobra e negociação de prazos."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="rounded-2xl border-[#DCE8D6]"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
                className="rounded-xl border-[#DCE8D6]"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white"
              >
                {saving ? 'Gravando...' : editingDept ? 'Salvar Alterações' : 'Cadastrar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Excluir Departamento?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2">
              Tem certeza que deseja remover o departamento <strong>"{deptToDelete?.name}"</strong>?
              Os colaboradores vinculados a ele poderão ter o setor desvinculado.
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
