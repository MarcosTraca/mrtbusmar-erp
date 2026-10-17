import { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  Trash2,
  ArrowLeftRight,
  Building,
  Package,
  Calendar,
  AlertCircle,
  TrendingUp,
  ArrowDownRight,
  ArrowUpRight,
  PhoneCall,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { getClients, type ClientModel } from '@/services/clients'
import { getItems, type ItemModel } from '@/services/items'
import {
  createMovement,
  getMovementById,
  deleteMovement,
  type MovementModel,
  type MovementType,
} from '@/services/movements'
import { useToast } from '@/hooks/use-toast'

export default function MovimentacaoForm() {
  const { id } = useParams<{ id: string }>()
  const isEditing = Boolean(id && id !== 'novo')
  const navigate = useNavigate()
  const { toast } = useToast()

  const [clients, setClients] = useState<ClientModel[]>([])
  const [items, setItems] = useState<ItemModel[]>([])
  const [loadingData, setLoadingData] = useState(true)
  const [saving, setSaving] = useState(false)

  // Campos do formulário
  const [type, setType] = useState<MovementType>('Entrada')
  const [clientId, setClientId] = useState('')
  const [itemId, setItemId] = useState('')
  const [quantity, setQuantity] = useState<number | ''>(1)
  const [date, setDate] = useState(() => {
    const now = new Date()
    return now.toISOString().slice(0, 16) // formato yyyy-MM-ddTHH:mm
  })
  const [notes, setNotes] = useState('')

  // Para detalhe/edição existente
  const [existingMovement, setExistingMovement] = useState<MovementModel | null>(null)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Erros de validação
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  useEffect(() => {
    const loadSelects = async () => {
      try {
        const [clis, itms] = await Promise.all([getClients(), getItems()])
        setClients(clis)
        setItems(itms)

        if (isEditing && id) {
          const mov = await getMovementById(id)
          setExistingMovement(mov)
          setType(mov.type)
          setClientId(mov.client || '')
          setItemId(mov.item || '')
          setQuantity(mov.quantity || 1)
          if (mov.date) {
            setDate(mov.date.slice(0, 16).replace(' ', 'T'))
          }
          setNotes(mov.notes || '')
        }
      } catch (err) {
        console.error('Erro ao carregar opções:', err)
        toast({
          title: 'Erro',
          description: 'Não foi possível carregar os dados necessários.',
          variant: 'destructive',
        })
      } finally {
        setLoadingData(false)
      }
    }

    loadSelects()
  }, [id, isEditing])

  const selectedItem = items.find((i) => i.id === itemId)

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!type) errs.type = 'Selecione o tipo de movimentação.'
    if (!clientId) errs.client = 'Selecione o cliente envolvido.'
    if (!itemId) errs.item = 'Selecione o item ou serviço.'

    if (quantity === '' || Number(quantity) <= 0) {
      errs.quantity = 'A quantidade deve ser maior que zero.'
    } else if (
      (type === 'Saída' || type === 'Enviado à produção') &&
      selectedItem &&
      selectedItem.category !== 'Serviço'
    ) {
      const available = selectedItem.quantity || 0
      if (Number(quantity) > available) {
        errs.quantity = `Estoque insuficiente. Disponível: ${available} ${selectedItem.unit || 'un'}`
      }
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setSaving(true)
    const formattedDate = date ? date.replace('T', ' ') + ':00' : new Date().toISOString()

    try {
      if (isEditing) {
        toast({
          title: 'Registro bloqueado',
          description:
            'Para manter a integridade contábil do estoque, exclua esta movimentação e lance uma nova com os dados corretos.',
          variant: 'destructive',
        })
        setSaving(false)
        return
      }

      await createMovement({
        type,
        client: clientId,
        item: itemId,
        quantity: Number(quantity),
        date: formattedDate,
        notes: notes.trim(),
      })

      toast({
        title: 'Movimentação registrada!',
        description:
          type === 'Entrada'
            ? 'Estoque atualizado (+ soma).'
            : type === 'Atendimento do dia'
              ? 'Atendimento gravado no histórico.'
              : 'Estoque baixado (- saída/produção).',
      })
      navigate('/movimentacoes')
    } catch (err: any) {
      console.error('Erro ao criar movimentação:', err)
      const msg = err?.message || 'Falha ao registrar movimentação.'
      setErrors((prev) => ({ ...prev, quantity: msg }))
      toast({
        title: 'Não foi possível salvar',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!id) return
    setDeleting(true)
    try {
      await deleteMovement(id)
      toast({
        title: 'Movimentação excluída',
        description: 'O estoque do item foi revertido automaticamente.',
      })
      navigate('/movimentacoes')
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível reverter a movimentação.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
      setDeleteModalOpen(false)
    }
  }

  const typeOptions: { label: string; value: MovementType; desc: string; icon: any }[] = [
    {
      label: 'Entrada',
      value: 'Entrada',
      desc: 'Recebimento de bobina/chapa do fornecedor (soma ao estoque)',
      icon: ArrowDownRight,
    },
    {
      label: 'Enviado à produção',
      value: 'Enviado à produção',
      desc: 'Chapa/tubo encaminhado ao corte laser ou dobra CNC (baixa no estoque)',
      icon: TrendingUp,
    },
    {
      label: 'Saída',
      value: 'Saída',
      desc: 'Peça ou material entregue ao cliente (baixa no estoque)',
      icon: ArrowUpRight,
    },
    {
      label: 'Atendimento do dia',
      value: 'Atendimento do dia',
      desc: 'Cotação, contato comercial ou alinhamento técnico (não altera estoque)',
      icon: PhoneCall,
    },
  ]

  if (loadingData) {
    return (
      <div className="py-20 text-center">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
        <p className="text-xs text-[#6E7A68]">Carregando formulário...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto animate-fade-in pb-12">
      {/* Topo / Voltar */}
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/movimentacoes"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B8C51] hover:text-[#3F6B37]"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para Lista de Movimentações
        </Link>

        {isEditing && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setDeleteModalOpen(true)}
            className="h-9 px-3 rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1.5"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Excluir (Reverter Estoque)
          </Button>
        )}
      </div>

      <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
        <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E]">
          {isEditing ? 'Detalhes da Movimentação' : 'Nova Movimentação de Estoque / Atendimento'}
        </h1>
        <p className="text-xs sm:text-sm text-[#6E7A68] mt-1">
          Registre entradas de matéria-prima, envio às máquinas de corte ou atendimentos realizados.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-5">
          {/* SELETOR DE TIPO (Pills Segmentados) */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-[#22301E]">Tipo de Movimentação *</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {typeOptions.map((opt) => {
                const Icon = opt.icon
                const isSelected = type === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isEditing}
                    onClick={() => setType(opt.value)}
                    className={`p-3 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                      isSelected
                        ? 'border-[#5B8C51] bg-[#EDF4E9] shadow-[0_2px_10px_rgba(91,140,81,0.15)] ring-2 ring-[#8FB887]'
                        : 'border-[#DCE8D6] bg-white hover:bg-[#F9FCF8]'
                    }`}
                  >
                    <div
                      className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected ? 'bg-[#5B8C51] text-white' : 'bg-[#F4F8F2] text-[#6E7A68]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-semibold text-xs text-[#22301E]">{opt.label}</p>
                      <p className="text-[11px] text-[#6E7A68] leading-tight mt-0.5">{opt.desc}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* CLIENTE */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#22301E]">Cliente Relacionado *</Label>
            <Select value={clientId} onValueChange={setClientId} disabled={isEditing}>
              <SelectTrigger
                className={`h-11 rounded-xl border-[#DCE8D6] ${
                  errors.client ? 'border-[#C76A5A]' : ''
                }`}
              >
                <SelectValue placeholder="Selecione a empresa parceira..." />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-[#DCE8D6]">
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} {c.cnpj ? `(${c.cnpj})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.client && (
              <p className="text-[11px] text-[#C76A5A] font-medium">{errors.client}</p>
            )}
          </div>

          {/* ITEM */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#22301E]">
              Item / Matéria-prima / Serviço *
            </Label>
            <Select value={itemId} onValueChange={setItemId} disabled={isEditing}>
              <SelectTrigger
                className={`h-11 rounded-xl border-[#DCE8D6] ${
                  errors.item ? 'border-[#C76A5A]' : ''
                }`}
              >
                <SelectValue placeholder="Selecione a chapa, tubo ou serviço..." />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-[#DCE8D6]">
                {items.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.name} — Estoque atual: {i.quantity} {i.unit || 'un'} ({i.category || 'Item'})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.item && <p className="text-[11px] text-[#C76A5A] font-medium">{errors.item}</p>}
            {selectedItem && (
              <div className="mt-1 p-2 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] text-[11px] text-[#3F6B37] flex items-center justify-between">
                <span>
                  Disponível em estoque:{' '}
                  <strong>
                    {selectedItem.quantity} {selectedItem.unit || 'un'}
                  </strong>
                </span>
                <span>
                  Preço ref.:{' '}
                  {Number(selectedItem.price || 0).toLocaleString('pt-BR', {
                    style: 'currency',
                    currency: 'BRL',
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
            )}
          </div>

          {/* QUANTIDADE E DATA */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="quantity" className="text-xs font-semibold text-[#22301E]">
                Quantidade {selectedItem?.unit ? `(${selectedItem.unit})` : ''} *
              </Label>
              <Input
                id="quantity"
                type="number"
                step="any"
                min="0.01"
                placeholder="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value === '' ? '' : Number(e.target.value))}
                disabled={isEditing}
                className={`h-11 rounded-xl border-[#DCE8D6] ${
                  errors.quantity ? 'border-[#C76A5A] focus-visible:ring-[#C76A5A]' : ''
                }`}
              />
              {errors.quantity && (
                <p className="text-[11px] text-[#C76A5A] font-medium flex items-center gap-1 mt-1">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {errors.quantity}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="date" className="text-xs font-semibold text-[#22301E]">
                Data e Hora
              </Label>
              <Input
                id="date"
                type="datetime-local"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={isEditing}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>
          </div>

          {/* OBSERVAÇÃO */}
          <div className="space-y-1.5">
            <Label htmlFor="notes" className="text-xs font-semibold text-[#22301E]">
              Observação / Histórico do Atendimento
            </Label>
            <Textarea
              id="notes"
              rows={3}
              placeholder="Ex.: Corte a laser de 40 tampos industriais; cotação enviada via WhatsApp de compras; recebimento de bobina com certificado de qualidade."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isEditing}
              className="rounded-2xl border-[#DCE8D6]"
            />
          </div>
        </div>

        {/* Botões de Ação */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/movimentacoes')}
            className="h-11 px-6 rounded-2xl border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F4F8F2] text-xs font-semibold"
          >
            {isEditing ? 'Voltar' : 'Cancelar'}
          </Button>

          {!isEditing && (
            <Button
              type="submit"
              disabled={saving}
              className="h-11 px-8 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Registrando...' : 'Confirmar Movimentação'}
            </Button>
          )}
        </div>
      </form>

      {/* Modal de Exclusão (Reversão de Estoque) */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Excluir Movimentação?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2">
              Ao excluir esta movimentação, o saldo do item será{' '}
              <strong>revertido automaticamente</strong> no estoque:
              <br />• Se foi Saída/Produção, a quantidade será somada de volta.
              <br />• Se foi Entrada, a quantidade será subtraída.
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
              {deleting ? 'Revertendo...' : 'Sim, Excluir e Reverter Estoque'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
