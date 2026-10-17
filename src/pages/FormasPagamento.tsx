import { useState, useEffect } from 'react'
import { CreditCard, Plus, Search, Trash2, Edit2, Layers, Banknote, Percent } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  getPaymentMethods,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod,
  type PaymentMethodModel,
  formatPaymentMethodLabel,
} from '@/services/paymentMethods'
import { useToast } from '@/hooks/use-toast'

export default function FormasPagamento() {
  const { toast } = useToast()
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodModel[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Modal de criação / edição
  const [formOpen, setFormOpen] = useState(false)
  const [editingMethod, setEditingMethod] = useState<PaymentMethodModel | null>(null)
  const [saving, setSaving] = useState(false)

  // Campos do formulário
  const [name, setName] = useState('')
  const [installments, setInstallments] = useState<string>('1')
  const [intervaloDias, setIntervaloDias] = useState<string>('30')
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({})

  // Modal de exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [methodToDelete, setMethodToDelete] = useState<PaymentMethodModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async (query = '') => {
    try {
      setLoading(true)
      const data = await getPaymentMethods(query)
      setPaymentMethods(data)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível buscar as formas de pagamento.',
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
    setEditingMethod(null)
    setName('')
    setInstallments('1')
    setIntervaloDias('30')
    setFormErrors({})
    setFormOpen(true)
  }

  const openEditModal = (method: PaymentMethodModel) => {
    setEditingMethod(method)
    setName(method.name || '')
    setInstallments(
      method.installments !== undefined && method.installments !== null
        ? String(method.installments)
        : '1',
    )
    setIntervaloDias(
      method.intervalo_dias !== undefined && method.intervalo_dias !== null
        ? String(method.intervalo_dias)
        : '30',
    )
    setFormErrors({})
    setFormOpen(true)
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'Nome da forma de pagamento é obrigatório.'
    }
    const instNum = Number(installments)
    if (installments && (isNaN(instNum) || instNum < 1 || !Number.isInteger(instNum))) {
      errs.installments = 'Quantidade de parcelas deve ser um número inteiro maior ou igual a 1.'
    }
    const daysNum = Number(intervaloDias)
    if (intervaloDias && (isNaN(daysNum) || daysNum < 1 || !Number.isInteger(daysNum))) {
      errs.intervaloDias = 'Dias entre parcelas deve ser um número inteiro maior ou igual a 1.'
    }
    setFormErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setSaving(true)
    const instNum = installments ? parseInt(installments, 10) : 1
    const daysNum = intervaloDias ? parseInt(intervaloDias, 10) : 30
    const payload = {
      name: name.trim(),
      installments: isNaN(instNum) ? 1 : instNum,
      intervalo_dias: isNaN(daysNum) ? 30 : daysNum,
    }

    try {
      if (editingMethod) {
        await updatePaymentMethod(editingMethod.id, payload)
        toast({
          title: 'Forma de pagamento atualizada',
          description: `"${payload.name}" foi alterada com sucesso.`,
        })
      } else {
        await createPaymentMethod(payload)
        toast({
          title: 'Forma de pagamento cadastrada',
          description: `"${payload.name}" foi adicionada ao sistema.`,
        })
      }
      setFormOpen(false)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao salvar forma de pagamento.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = (method: PaymentMethodModel) => {
    setMethodToDelete(method)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!methodToDelete) return
    setDeleting(true)
    try {
      await deletePaymentMethod(methodToDelete.id)
      toast({
        title: 'Forma de pagamento excluída',
        description: `"${methodToDelete.name}" foi removida do cadastro.`,
      })
      setDeleteModalOpen(false)
      setMethodToDelete(null)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível remover a forma de pagamento.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5B8C51]">
            <CreditCard className="h-4 w-4" />
            Condições Comerciais & Faturamento
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            Formas de Pagamento
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Cadastre as condições de pagamento autorizadas e a quantidade de parcelas. Essas opções
            alimentam automaticamente a lista suspensa na ficha cadastral de Pessoa Jurídica com
            faturamento liberado.
          </p>
        </div>

        <Button
          onClick={openCreateModal}
          className="h-11 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2 self-start sm:self-auto shrink-0"
        >
          <Plus className="h-4 w-4" />
          Cadastrar Forma de Pagamento
        </Button>
      </div>

      {/* Barra de Filtro / Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex items-center gap-3">
        <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
        <Input
          type="text"
          placeholder="Buscar forma de pagamento..."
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
          <p className="text-xs text-[#6E7A68]">Carregando formas de pagamento...</p>
        </div>
      ) : paymentMethods.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#DCE8D6]">
          <Layers className="h-12 w-12 text-[#8FB887] mx-auto mb-3" />
          <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
            Nenhuma forma de pagamento cadastrada
          </h3>
          <p className="text-xs text-[#6E7A68] mt-1 mb-4 max-w-md mx-auto">
            {search
              ? 'Nenhuma forma de pagamento corresponde aos termos da busca.'
              : 'Cadastre condições como À vista (1x), Sinal + retirada (2x), etc.'}
          </p>
          <Button
            onClick={openCreateModal}
            className="h-10 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Cadastrar Forma de Pagamento
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {paymentMethods.map((pm) => (
            <div
              key={pm.id}
              className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(91,140,81,0.04)] hover:shadow-[0_6px_22px_rgba(91,140,81,0.08)] transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-3 pb-3 border-b border-[#EDF4E9]">
                  <div className="h-11 w-11 rounded-2xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center font-bold text-lg border border-[#8FB887]/40 shrink-0">
                    <Banknote className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-sm text-[#22301E] truncate">{pm.name}</h3>
                    <p className="text-[11px] text-[#6E7A68]">
                      {pm.installments && pm.installments > 1
                        ? `${String(pm.installments).padStart(2, '0')} parcelas`
                        : '01 parcela (à vista)'}
                    </p>
                  </div>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-xl bg-[#F4F8F2] text-[#3F6B37] text-xs font-bold border border-[#DCE8D6] shrink-0">
                    {String(pm.installments || 1).padStart(2, '0')}x
                  </span>
                </div>

                <div className="py-3 text-xs text-[#4A5545] space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[11px] text-[#6E7A68]">Intervalo:</span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#EDF4E9] text-[#3F6B37] font-semibold text-[11px]">
                      Parcelas a cada {pm.intervalo_dias || 30} dias
                    </span>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#6E7A68]">Exibição no cadastro de cliente:</p>
                    <p className="font-semibold text-[#22301E] mt-0.5">
                      {formatPaymentMethodLabel(pm)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#EDF4E9] flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openEditModal(pm)}
                  className="h-8 px-2.5 rounded-xl border-[#DCE8D6] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Editar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => confirmDelete(pm)}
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

      {/* Modal de Formulário (Cadastrar / Editar) */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                {editingMethod ? 'Editar Forma de Pagamento' : 'Cadastrar Forma de Pagamento'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                Informe o nome da forma de pagamento e a quantidade de parcelas permitidas.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="methodName" className="text-xs font-semibold text-[#22301E]">
                  Forma de Pagamento *
                </Label>
                <Input
                  id="methodName"
                  type="text"
                  placeholder="Ex.: À vista, Sinal + retirada, Boleto faturado..."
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="installments" className="text-xs font-semibold text-[#22301E]">
                    Quantidade de Parcelas *
                  </Label>
                  <Input
                    id="installments"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="1"
                    value={installments}
                    onChange={(e) => setInstallments(e.target.value)}
                    className={`h-11 rounded-xl border-[#DCE8D6] ${
                      formErrors.installments ? 'border-[#C76A5A]' : ''
                    }`}
                  />
                  {formErrors.installments && (
                    <p className="text-[11px] text-[#C76A5A] font-medium">
                      {formErrors.installments}
                    </p>
                  )}
                  <p className="text-[11px] text-[#6E7A68]">Ex.: 1 para à vista, 2, 3...</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="intervaloDias" className="text-xs font-semibold text-[#22301E]">
                    Dias entre Parcelas *
                  </Label>
                  <Input
                    id="intervaloDias"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="30"
                    value={intervaloDias}
                    onChange={(e) => setIntervaloDias(e.target.value)}
                    className={`h-11 rounded-xl border-[#DCE8D6] ${
                      formErrors.intervaloDias ? 'border-[#C76A5A]' : ''
                    }`}
                  />
                  {formErrors.intervaloDias && (
                    <p className="text-[11px] text-[#C76A5A] font-medium">
                      {formErrors.intervaloDias}
                    </p>
                  )}
                  <p className="text-[11px] text-[#6E7A68]">Ex.: 30, 15, 7 (padrão 30)</p>
                </div>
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
                {saving ? 'Salvando...' : editingMethod ? 'Salvar Alterações' : 'Cadastrar'}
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
              Excluir Forma de Pagamento?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2">
              Tem certeza que deseja remover <strong>"{methodToDelete?.name}"</strong>? Clientes que
              utilizam esta condição continuarão com o texto gravado em seus cadastros.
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
              {deleting ? 'Excluindo...' : 'Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
