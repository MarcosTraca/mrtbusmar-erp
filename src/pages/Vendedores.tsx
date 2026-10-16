import { useState, useEffect } from 'react'
import {
  Users,
  Plus,
  Search,
  Phone,
  MessageSquare,
  Percent,
  Mail,
  Trash2,
  Edit2,
  AlertCircle,
  FileText,
  BadgeCheck,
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
  getSellers,
  createSeller,
  updateSeller,
  deleteSeller,
  type SellerModel,
} from '@/services/sellers'
import { formatCpf, formatPhone } from '@/services/externalLookup'
import { useToast } from '@/hooks/use-toast'

export default function Vendedores() {
  const { toast } = useToast()
  const [sellers, setSellers] = useState<SellerModel[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Modal de criação / edição
  const [formOpen, setFormOpen] = useState(false)
  const [editingSeller, setEditingSeller] = useState<SellerModel | null>(null)
  const [saving, setSaving] = useState(false)

  // Campos do formulário
  const [name, setName] = useState('')
  const [cpf, setCpf] = useState('')
  const [phone, setPhone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [commissionRate, setCommissionRate] = useState<number | string>('')
  const [email, setEmail] = useState('')
  const [notes, setNotes] = useState('')
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({})

  // Modal de exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [sellerToDelete, setSellerToDelete] = useState<SellerModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async (query = '') => {
    try {
      setLoading(true)
      const data = await getSellers(query)
      setSellers(data)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível buscar a lista de vendedores.',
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
    setEditingSeller(null)
    setName('')
    setCpf('')
    setPhone('')
    setWhatsapp('')
    setCommissionRate('')
    setEmail('')
    setNotes('')
    setFormErrors({})
    setFormOpen(true)
  }

  const openEditModal = (seller: SellerModel) => {
    setEditingSeller(seller)
    setName(seller.name || '')
    setCpf(seller.cpf ? formatCpf(seller.cpf) : '')
    setPhone(seller.phone ? formatPhone(seller.phone) : '')
    setWhatsapp(seller.whatsapp ? formatPhone(seller.whatsapp) : '')
    setCommissionRate(seller.commission_rate ?? '')
    setEmail(seller.email || '')
    setNotes(seller.notes || '')
    setFormErrors({})
    setFormOpen(true)
  }

  const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCpf(formatCpf(e.target.value))
  }

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(formatPhone(e.target.value))
  }

  const handleWhatsappChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setWhatsapp(formatPhone(e.target.value))
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'Nome do vendedor é obrigatório.'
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
      cpf: cpf.trim(),
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      commission_rate: commissionRate === '' ? 0 : Number(commissionRate),
      email: email.trim(),
      notes: notes.trim(),
    }

    try {
      if (editingSeller) {
        await updateSeller(editingSeller.id, payload)
        toast({
          title: 'Vendedor atualizado',
          description: `Os dados de ${payload.name} foram salvos com sucesso.`,
        })
      } else {
        await createSeller(payload)
        toast({
          title: 'Vendedor cadastrado',
          description: `${payload.name} foi adicionado à equipe comercial.`,
        })
      }
      setFormOpen(false)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao gravar os dados do vendedor.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = (seller: SellerModel) => {
    setSellerToDelete(seller)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!sellerToDelete) return
    setDeleting(true)
    try {
      await deleteSeller(sellerToDelete.id)
      toast({
        title: 'Vendedor excluído',
        description: `${sellerToDelete.name} foi removido com sucesso.`,
      })
      setDeleteModalOpen(false)
      setSellerToDelete(null)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível remover o vendedor.',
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
            <BadgeCheck className="h-4 w-4" />
            Equipe Comercial MRT Busmar
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            Cadastro de Vendedores
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Gerencie os vendedores responsáveis pelo atendimento a clientes, cotações de corte e
            dobra e cálculo de comissões.
          </p>
        </div>

        <Button
          onClick={openCreateModal}
          className="h-11 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2 self-start sm:self-auto shrink-0"
        >
          <Plus className="h-4 w-4" />
          Novo Vendedor
        </Button>
      </div>

      {/* Barra de Filtro / Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex items-center gap-3">
        <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
        <Input
          type="text"
          placeholder="Buscar vendedor por nome, CPF, telefone ou e-mail..."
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
          <p className="text-xs text-[#6E7A68]">Carregando vendedores...</p>
        </div>
      ) : sellers.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#DCE8D6]">
          <Users className="h-12 w-12 text-[#8FB887] mx-auto mb-3" />
          <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
            Nenhum vendedor encontrado
          </h3>
          <p className="text-xs text-[#6E7A68] mt-1 mb-4 max-w-md mx-auto">
            {search
              ? 'Não encontramos nenhum vendedor com os termos pesquisados.'
              : 'Cadastre o primeiro vendedor para poder vinculá-lo aos cadastros de clientes.'}
          </p>
          <Button
            onClick={openCreateModal}
            className="h-10 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Cadastrar Vendedor
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sellers.map((seller) => (
            <div
              key={seller.id}
              className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(91,140,81,0.04)] hover:shadow-[0_6px_22px_rgba(91,140,81,0.08)] transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EDF4E9]">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 rounded-2xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center font-serif italic font-bold text-lg border border-[#8FB887]/40 shrink-0">
                      {seller.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-sm text-[#22301E] truncate">
                        {seller.name}
                      </h3>
                      {seller.cpf && (
                        <p className="text-[11px] text-[#6E7A68] font-mono">
                          CPF: {formatCpf(seller.cpf)}
                        </p>
                      )}
                    </div>
                  </div>

                  {seller.commission_rate !== undefined && seller.commission_rate !== null && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#EDF4E9] text-[#3F6B37] font-semibold text-xs border border-[#8FB887]/30 shrink-0">
                      <Percent className="h-3 w-3" />
                      {seller.commission_rate}%
                    </span>
                  )}
                </div>

                <div className="py-3 space-y-2 text-xs text-[#4A5545]">
                  {seller.whatsapp && (
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                      <span className="truncate">WhatsApp: {seller.whatsapp}</span>
                    </div>
                  )}
                  {seller.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-[#6E7A68] shrink-0" />
                      <span className="truncate">Tel: {seller.phone}</span>
                    </div>
                  )}
                  {seller.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-[#6E7A68] shrink-0" />
                      <span className="truncate">{seller.email}</span>
                    </div>
                  )}
                  {seller.notes && (
                    <div className="pt-2 text-[11px] text-[#6E7A68] line-clamp-2 italic">
                      "{seller.notes}"
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#EDF4E9] flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openEditModal(seller)}
                  className="h-8 px-2.5 rounded-xl border-[#DCE8D6] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Editar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => confirmDelete(seller)}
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
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-xl">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                {editingSeller ? 'Editar Vendedor' : 'Cadastrar Novo Vendedor'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                Informe os dados de contato e percentual de comissão para fechamento de pedidos.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="sellerName" className="text-xs font-semibold text-[#22301E]">
                  Nome Completo *
                </Label>
                <Input
                  id="sellerName"
                  type="text"
                  placeholder="Ex.: Carlos Eduardo Silveira"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`h-11 rounded-xl border-[#DCE8D6] ${
                    formErrors.name ? 'border-[#C76A5A]' : ''
                  }`}
                />
                {formErrors.name && (
                  <p className="text-[11px] text-[#C76A5A] font-medium">{formErrors.name}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sellerCpf" className="text-xs font-semibold text-[#22301E]">
                    CPF
                  </Label>
                  <Input
                    id="sellerCpf"
                    type="text"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={handleCpfChange}
                    className="h-11 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="sellerCommission"
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    % de Comissão
                  </Label>
                  <div className="relative">
                    <Input
                      id="sellerCommission"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      placeholder="Ex.: 3.5"
                      value={commissionRate}
                      onChange={(e) => setCommissionRate(e.target.value)}
                      className="h-11 rounded-xl border-[#DCE8D6] pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#6E7A68]">
                      %
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sellerWhatsapp" className="text-xs font-semibold text-[#22301E]">
                    Tel / WhatsApp
                  </Label>
                  <Input
                    id="sellerWhatsapp"
                    type="text"
                    placeholder="(21) 98877-6655"
                    value={whatsapp}
                    onChange={handleWhatsappChange}
                    className="h-11 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sellerPhone" className="text-xs font-semibold text-[#22301E]">
                    Telefone Fixo (Opcional)
                  </Label>
                  <Input
                    id="sellerPhone"
                    type="text"
                    placeholder="(21) 3456-7810"
                    value={phone}
                    onChange={handlePhoneChange}
                    className="h-11 rounded-xl border-[#DCE8D6]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sellerEmail" className="text-xs font-semibold text-[#22301E]">
                  E-mail Profissional
                </Label>
                <Input
                  id="sellerEmail"
                  type="email"
                  placeholder="vendedor@mrtbusmar.com.br"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 rounded-xl border-[#DCE8D6]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sellerNotes" className="text-xs font-semibold text-[#22301E]">
                  Observações / Região de Atuação
                </Label>
                <Textarea
                  id="sellerNotes"
                  rows={3}
                  placeholder="Ex.: Especialista em corte a laser para galpões industriais e naval na Baixada e Zona Norte."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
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
                {saving ? 'Gravando...' : editingSeller ? 'Salvar Alterações' : 'Cadastrar'}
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
              Excluir Vendedor?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2">
              Tem certeza que deseja remover o vendedor <strong>"{sellerToDelete?.name}"</strong>?
              Os clientes anteriormente vinculados a ele não serão apagados, mas a indicação do
              vendedor precisará ser atualizada.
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
