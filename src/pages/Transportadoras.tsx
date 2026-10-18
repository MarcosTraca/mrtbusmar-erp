import { useEffect, useState } from 'react'
import {
  Truck,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Loader2,
  Phone,
  Mail,
  FileText,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { useModulePermission } from '@/hooks/use-module-permission'
import { formatCpf, formatPhone } from '@/services/externalLookup'
import {
  getTransportadoras,
  createTransportadora,
  updateTransportadora,
  deleteTransportadora,
  type TransportadoraModel,
  type TransportadoraInput,
} from '@/services/transportadoras'
import { formatLicensePlate } from '@/components/QuickTransportadoraModal'

export default function Transportadoras() {
  const { toast } = useToast()
  const { canAdd, canUpdate, canDelete } = useModulePermission('cadastros')

  const [transportadoras, setTransportadoras] = useState<TransportadoraModel[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')

  // Modal formulário completo (Novo / Edição)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<TransportadoraModel | null>(null)
  const [formData, setFormData] = useState<TransportadoraInput>({
    nome: '',
    placa: '',
    cpf: '',
    telefone: '',
    email: '',
    observacoes: '',
    ativo: true,
  })
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  // Modal confirmação de exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<TransportadoraModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async () => {
    setLoading(true)
    try {
      const data = await getTransportadoras(searchTerm)
      setTransportadoras(data)
    } catch (err) {
      console.error('Erro ao carregar transportadoras:', err)
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível buscar a lista de transportadoras.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [searchTerm])

  const handleOpenCreate = () => {
    setEditingItem(null)
    setFormData({
      nome: '',
      placa: '',
      cpf: '',
      telefone: '',
      email: '',
      observacoes: '',
      ativo: true,
    })
    setErrors({})
    setModalOpen(true)
  }

  const handleOpenEdit = (item: TransportadoraModel) => {
    setEditingItem(item)
    setFormData({
      nome: item.nome || '',
      placa: item.placa || '',
      cpf: item.cpf || '',
      telefone: item.telefone || '',
      email: item.email || '',
      observacoes: item.observacoes || '',
      ativo: item.ativo !== false,
    })
    setErrors({})
    setModalOpen(true)
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!formData.nome.trim()) {
      errs.nome = 'Nome é obrigatório.'
    }

    const cleanPlaca = formData.placa.replace(/[^a-zA-Z0-9]/g, '')
    if (!cleanPlaca) {
      errs.placa = 'Placa é obrigatória.'
    } else if (cleanPlaca.length < 7) {
      errs.placa = 'Placa deve ter 7 caracteres (ex: ABC-1234 ou ABC1D23).'
    }

    const cleanCpf = formData.cpf.replace(/\D/g, '')
    if (!cleanCpf) {
      errs.cpf = 'CPF é obrigatório.'
    } else if (cleanCpf.length !== 11) {
      errs.cpf = 'CPF deve conter 11 dígitos.'
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setSaving(true)
    try {
      if (editingItem) {
        await updateTransportadora(editingItem.id, {
          nome: formData.nome.trim(),
          placa: formatLicensePlate(formData.placa),
          cpf: formatCpf(formData.cpf),
          telefone: formData.telefone ? formatPhone(formData.telefone) : '',
          email: formData.email?.trim() || '',
          observacoes: formData.observacoes?.trim() || '',
          ativo: formData.ativo,
        })
        toast({
          title: 'Transportadora atualizada',
          description: 'Os dados foram salvos com sucesso.',
        })
      } else {
        await createTransportadora({
          nome: formData.nome.trim(),
          placa: formatLicensePlate(formData.placa),
          cpf: formatCpf(formData.cpf),
          telefone: formData.telefone ? formatPhone(formData.telefone) : '',
          email: formData.email?.trim() || '',
          observacoes: formData.observacoes?.trim() || '',
          ativo: formData.ativo,
        })
        toast({
          title: 'Transportadora criada',
          description: 'A nova transportadora foi cadastrada com sucesso.',
        })
      }
      setModalOpen(false)
      loadData()
    } catch (err: any) {
      console.error('Erro ao salvar transportadora:', err)
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao salvar no banco de dados.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!itemToDelete) return
    setDeleting(true)
    try {
      await deleteTransportadora(itemToDelete.id)
      toast({
        title: 'Transportadora excluída',
        description: 'O registro foi removido com sucesso.',
      })
      setDeleteModalOpen(false)
      setItemToDelete(null)
      loadData()
    } catch (err: any) {
      console.error('Erro ao excluir:', err)
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Falha ao remover o registro.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif italic font-bold text-2xl text-[#22301E] flex items-center gap-2">
            <Truck className="h-6 w-6 text-[#5B8C51]" />
            Transportadoras e Motoristas
          </h1>
          <p className="text-xs text-[#6E7A68]">
            Cadastro de transportadoras e motoristas terceirizados para frete das propostas
          </p>
        </div>

        {canAdd && (
          <Button
            onClick={handleOpenCreate}
            className="h-10 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs flex items-center gap-2 shadow-[0_4px_12px_rgba(91,140,81,0.2)]"
          >
            <Plus className="h-4 w-4" />
            Nova Transportadora
          </Button>
        )}
      </div>

      {/* Barra de Busca e Filtros */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-sm flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8FA38A]" />
          <Input
            placeholder="Buscar por nome, placa ou CPF..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-10 rounded-xl border-[#DCE8D6] text-xs bg-[#FAFDF9] focus:bg-white"
          />
        </div>
        <span className="text-xs text-[#6E7A68] whitespace-nowrap hidden sm:inline">
          {transportadoras.length} {transportadoras.length === 1 ? 'registro' : 'registros'}
        </span>
      </div>

      {/* Tabela de Transportadoras */}
      <div className="bg-white rounded-2xl border border-[#DCE8D6] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#556350] font-semibold">
                <th className="py-3 px-4">Nome Motorista / Transportadora</th>
                <th className="py-3 px-4">Placa</th>
                <th className="py-3 px-4">CPF</th>
                <th className="py-3 px-4">Contato</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F5EE]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#6E7A68]">
                    <div className="flex items-center justify-center gap-2 text-xs">
                      <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                      Carregando transportadoras...
                    </div>
                  </td>
                </tr>
              ) : transportadoras.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#6E7A68]">
                    <p className="text-sm font-medium text-[#22301E]">
                      Nenhuma transportadora encontrada
                    </p>
                    <p className="text-xs text-[#8FA38A] mt-1">
                      {searchTerm
                        ? 'Nenhum resultado corresponde à sua busca.'
                        : 'Clique em "Nova Transportadora" para cadastrar.'}
                    </p>
                  </td>
                </tr>
              ) : (
                transportadoras.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAFCF9] transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#22301E]">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center shrink-0">
                          <Truck className="h-4 w-4" />
                        </div>
                        <div>
                          <div>{item.nome}</div>
                          {item.observacoes && (
                            <div className="text-[11px] text-[#8FA38A] font-normal truncate max-w-xs">
                              {item.observacoes}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono font-bold text-[#22301E]">
                      <span className="px-2 py-0.5 rounded-md bg-[#EDF4E9] text-[#3F6B37] border border-[#DCE8D6]">
                        {item.placa}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-[#556350]">{item.cpf}</td>

                    <td className="py-3 px-4 text-[#556350]">
                      <div className="space-y-0.5">
                        {item.telefone && (
                          <div className="flex items-center gap-1.5 text-[11px] font-mono">
                            <Phone className="h-3 w-3 text-[#5B8C51]" />
                            {item.telefone}
                          </div>
                        )}
                        {item.email && (
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <Mail className="h-3 w-3 text-[#245D9E]" />
                            <span className="truncate max-w-[160px]">{item.email}</span>
                          </div>
                        )}
                        {!item.telefone && !item.email && (
                          <span className="text-[#A2ADA0] italic text-[11px]">—</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-center">
                      {item.ativo !== false ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2E7D32] bg-[#E8F5E9] px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="h-3 w-3" />
                          Ativo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8F9B8C] bg-[#F0F2EF] px-2 py-0.5 rounded-full">
                          <XCircle className="h-3 w-3" />
                          Inativo
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canUpdate && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenEdit(item)}
                            className="h-8 w-8 p-0 text-[#3F6B37] hover:bg-[#EDF4E9]"
                            title="Editar"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setItemToDelete(item)
                              setDeleteModalOpen(true)
                            }}
                            className="h-8 w-8 p-0 text-[#C76A5A] hover:bg-[#FDF0EE]"
                            title="Excluir"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: FORMULÁRIO COMPLETO */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl border-[#DCE8D6]">
          <form onSubmit={handleSave}>
            <DialogHeader>
              <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] flex items-center gap-2">
                <div className="h-9 w-9 rounded-xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center">
                  <Truck className="h-5 w-5" />
                </div>
                {editingItem ? 'Editar Transportadora' : 'Cadastrar Transportadora'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                Campos com asterisco (<span className="text-[#C76A5A] font-semibold">*</span>) são
                obrigatórios: Nome, Placa e CPF.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 py-4">
              <div className="space-y-1">
                <Label htmlFor="transp-nome" className="text-xs font-semibold text-[#22301E]">
                  Nome Motorista / Transportadora <span className="text-[#C76A5A]">*</span>
                </Label>
                <Input
                  id="transp-nome"
                  type="text"
                  placeholder="Ex: Transportadora Santos / João da Silva"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  className={`h-10 rounded-xl border-[#DCE8D6] text-xs ${errors.nome ? 'border-[#C76A5A]' : ''}`}
                  autoFocus
                />
                {errors.nome && (
                  <p className="text-[11px] text-[#C76A5A] font-medium">{errors.nome}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="transp-placa" className="text-xs font-semibold text-[#22301E]">
                    Placa do Veículo <span className="text-[#C76A5A]">*</span>
                  </Label>
                  <Input
                    id="transp-placa"
                    type="text"
                    placeholder="ABC-1234 / ABC1D23"
                    value={formData.placa}
                    onChange={(e) =>
                      setFormData({ ...formData, placa: formatLicensePlate(e.target.value) })
                    }
                    maxLength={8}
                    className={`h-10 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase ${errors.placa ? 'border-[#C76A5A]' : ''}`}
                  />
                  {errors.placa && (
                    <p className="text-[11px] text-[#C76A5A] font-medium">{errors.placa}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="transp-cpf" className="text-xs font-semibold text-[#22301E]">
                    CPF <span className="text-[#C76A5A]">*</span>
                  </Label>
                  <Input
                    id="transp-cpf"
                    type="text"
                    placeholder="000.000.000-00"
                    value={formData.cpf}
                    onChange={(e) => setFormData({ ...formData, cpf: formatCpf(e.target.value) })}
                    maxLength={14}
                    className={`h-10 rounded-xl border-[#DCE8D6] text-xs font-mono ${errors.cpf ? 'border-[#C76A5A]' : ''}`}
                  />
                  {errors.cpf && (
                    <p className="text-[11px] text-[#C76A5A] font-medium">{errors.cpf}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="transp-tel" className="text-xs font-semibold text-[#22301E]">
                    Telefone
                  </Label>
                  <Input
                    id="transp-tel"
                    type="text"
                    placeholder="(00) 00000-0000"
                    value={formData.telefone || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, telefone: formatPhone(e.target.value) })
                    }
                    maxLength={15}
                    className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="transp-email" className="text-xs font-semibold text-[#22301E]">
                    E-mail
                  </Label>
                  <Input
                    id="transp-email"
                    type="email"
                    placeholder="contato@transportadora.com"
                    value={formData.email || ''}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="h-10 rounded-xl border-[#DCE8D6] text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="transp-obs"
                  className="text-xs font-semibold text-[#22301E] flex items-center gap-1.5"
                >
                  <FileText className="h-3.5 w-3.5 text-[#5B8C51]" />
                  Observações / Dados adicionais
                </Label>
                <Textarea
                  id="transp-obs"
                  rows={2}
                  placeholder="Informações de rotas, tipo de carroceria, contato de emergência..."
                  value={formData.observacoes || ''}
                  onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                  className="rounded-xl border-[#DCE8D6] text-xs resize-none"
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAF7] border border-[#E3EDE0]">
                <div>
                  <span className="text-xs font-semibold text-[#22301E] block">Cadastro Ativo</span>
                  <span className="text-[11px] text-[#6E7A68]">
                    Disponível para seleção nas propostas comerciais
                  </span>
                </div>
                <Switch
                  checked={formData.ativo}
                  onCheckedChange={(checked) => setFormData({ ...formData, ativo: checked })}
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded-xl border-[#DCE8D6] text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    Salvando...
                  </>
                ) : (
                  'Salvar'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: CONFIRMAÇÃO DE EXCLUSÃO */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#C76A5A] flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Excluir Transportadora
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja remover o cadastro da transportadora{' '}
              <strong className="text-[#22301E]">{itemToDelete?.nome}</strong> (Placa:{' '}
              {itemToDelete?.placa})? Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDeleteModalOpen(false)
                setItemToDelete(null)
              }}
              className="h-9 rounded-xl border-[#DCE8D6] text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="h-9 px-4 rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white font-semibold text-xs"
            >
              {deleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  Excluindo...
                </>
              ) : (
                'Confirmar Exclusão'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
