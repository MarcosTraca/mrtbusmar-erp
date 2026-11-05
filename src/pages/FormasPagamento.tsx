import { useState, useEffect } from 'react'
import {
  CreditCard,
  Plus,
  Search,
  Trash2,
  Edit2,
  Layers,
  Banknote,
  Calendar,
  Clock,
  ArrowRight,
  PlusCircle,
  X,
  HelpCircle,
} from 'lucide-react'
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
  type PaymentIntervalType,
  AVAILABLE_PAYMENT_TYPES,
  formatPaymentMethodLabel,
  parseCustomIntervals,
  parseFormasSelecionadas,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
} from '@/services/paymentMethods'
import { formatDate2Digits } from '@/lib/formatters'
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
  const [tipoIntervalo, setTipoIntervalo] = useState<PaymentIntervalType>('fixo')
  const [intervalosCustom, setIntervalosCustom] = useState<string>('')
  const [customIntervalList, setCustomIntervalList] = useState<number[]>([7, 18, 35])
  // Formas de pagamento selecionadas (Dinheiro, Cartão de Crédito, Cartão de Débito, Link, Transferência, Pix)
  const [formasSelecionadas, setFormasSelecionadas] = useState<string[]>([])
  // Flag de divisão de sinal + restante para condição À Vista
  const [permiteDividir, setPermiteDividir] = useState<boolean>(false)
  const [tipoSinal, setTipoSinal] = useState<'percentual' | 'valor'>('percentual')
  const [valorSinal, setValorSinal] = useState<string>('50')
  // Data base para pré-visualização (padrão hoje)
  const [baseDateStr, setBaseDateStr] = useState<string>(() =>
    new Date().toISOString().slice(0, 10),
  )
  const [targetDateInput, setTargetDateInput] = useState<string>('')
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
    setTipoIntervalo('fixo')
    setIntervalosCustom('')
    setCustomIntervalList([7, 18, 35])
    setFormasSelecionadas([])
    setPermiteDividir(false)
    setTipoSinal('percentual')
    setValorSinal('50')
    setBaseDateStr(new Date().toISOString().slice(0, 10))
    setTargetDateInput('')
    setFormErrors({})
    setFormOpen(true)
  }

  const openEditModal = (method: PaymentMethodModel) => {
    setEditingMethod(method)
    setName(method.name || '')
    const instCount =
      method.installments !== undefined && method.installments !== null
        ? String(method.installments)
        : '1'
    setInstallments(instCount)
    setIntervaloDias(
      method.intervalo_dias !== undefined && method.intervalo_dias !== null
        ? String(method.intervalo_dias)
        : '30',
    )
    const isAlt = method.tipo_intervalo === 'alternado'
    setTipoIntervalo(isAlt ? 'alternado' : 'fixo')
    const rawCust = method.intervalos_custom || ''
    setIntervalosCustom(rawCust)
    const parsed = parseCustomIntervals(rawCust)
    setCustomIntervalList(parsed.length > 0 ? parsed : [7, 18, 35])
    setFormasSelecionadas(parseFormasSelecionadas(method.formas_selecionadas))
    setPermiteDividir(Boolean(method.permite_dividir))
    setTipoSinal(method.tipo_sinal === 'valor' ? 'valor' : 'percentual')
    setValorSinal(
      method.valor_sinal !== undefined && method.valor_sinal !== null
        ? String(method.valor_sinal)
        : '50',
    )
    setBaseDateStr(new Date().toISOString().slice(0, 10))
    setTargetDateInput('')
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
    const isCashCondition = instNum <= 1 || name.toLowerCase().includes('vista')

    if (!isCashCondition) {
      if (tipoIntervalo === 'fixo') {
        const daysNum = Number(intervaloDias)
        if (intervaloDias && (isNaN(daysNum) || daysNum < 1 || !Number.isInteger(daysNum))) {
          errs.intervaloDias = 'Dias entre parcelas deve ser um número inteiro maior ou igual a 1.'
        }
      } else {
        const intervals = parseCustomIntervals(intervalosCustom)
        if (intervals.length === 0 && customIntervalList.length === 0) {
          errs.intervalosCustom = 'Informe ao menos um intervalo de dias (ex.: 7, 18, 35).'
        }
      }
    }

    if (isCashCondition && permiteDividir) {
      const sVal = Number(valorSinal)
      if (isNaN(sVal) || sVal <= 0) {
        errs.valorSinal = 'Informe um valor ou percentual de sinal válido maior que zero.'
      } else if (tipoSinal === 'percentual' && sVal >= 100) {
        errs.valorSinal = 'O percentual de sinal deve ser menor que 100% para permitir a divisão.'
      }
    }
    setFormErrors(errs)
    return Object.keys(errs).length === 0
  }

  // Atualiza intervalos_custom quando os campos individuais mudam
  const handleUpdateCustomIntervalItem = (index: number, valStr: string) => {
    const val = parseInt(valStr, 10) || 0
    const updated = [...customIntervalList]
    updated[index] = val
    setCustomIntervalList(updated)
    setIntervalosCustom(updated.filter((n) => n > 0).join(', '))
  }

  const handleAddCustomIntervalItem = () => {
    const last = customIntervalList[customIntervalList.length - 1] || 30
    const updated = [...customIntervalList, last]
    setCustomIntervalList(updated)
    setIntervalosCustom(updated.join(', '))
    // Atualiza automaticamente o número de parcelas para coincidir
    if (Number(installments) < updated.length) {
      setInstallments(String(updated.length))
    }
  }

  const handleRemoveCustomIntervalItem = (index: number) => {
    if (customIntervalList.length <= 1) return
    const updated = customIntervalList.filter((_, i) => i !== index)
    setCustomIntervalList(updated)
    setIntervalosCustom(updated.join(', '))
  }

  // Usuário insere uma DATA diretamente e o sistema calcula os dias decorridos a partir da base
  const handleAddDateDirectly = () => {
    if (!targetDateInput) return
    const target = new Date(`${targetDateInput}T12:00:00`)
    const base = new Date(`${baseDateStr}T12:00:00`)
    const diffMs = target.getTime() - base.getTime()
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24))

    if (diffDays <= 0) {
      toast({
        title: 'Data inválida',
        description: 'A data informada deve ser posterior à data base.',
        variant: 'destructive',
      })
      return
    }

    // Calcula a distância da última parcela ou da base
    const currentOffsets = customIntervalList.reduce((acc, curr) => acc + curr, 0)
    let step = diffDays - currentOffsets
    if (step <= 0) {
      step = diffDays // Caso esteja inserindo como offset absoluto
    }

    const updated = [...customIntervalList, Math.max(1, step)]
    setCustomIntervalList(updated)
    setIntervalosCustom(updated.join(', '))
    setTargetDateInput('')
    if (Number(installments) < updated.length) {
      setInstallments(String(updated.length))
    }
    toast({
      title: 'Intervalo calculado!',
      description: `Data ${formatDate2Digits(targetDateInput)} adicionada (+${step} dias).`,
    })
  }

  // Cálculo de pré-visualização reativo
  const previewData = () => {
    const instNum = Math.max(1, parseInt(installments, 10) || 1)
    const isAlt = tipoIntervalo === 'alternado'
    const daysNum = parseInt(intervaloDias, 10) || 30
    const custStr = intervalosCustom || customIntervalList.join(', ')

    const offsets = calculateInstallmentDayOffsets({
      installments: instNum,
      intervalo_dias: daysNum,
      tipo_intervalo: tipoIntervalo,
      intervalos_custom: isAlt ? custStr : undefined,
    })

    const base = new Date(`${baseDateStr}T12:00:00`)
    const dueDates = calculateDueDatePreviews(base, offsets)

    return {
      offsets,
      dueDates,
    }
  }

  const { offsets: previewOffsets, dueDates: previewDueDates } = previewData()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setSaving(true)
    const instNum = installments ? parseInt(installments, 10) : 1
    const daysNum = intervaloDias ? parseInt(intervaloDias, 10) : 30
    const finalCustomStr =
      tipoIntervalo === 'alternado'
        ? (intervalosCustom || customIntervalList.join(', ')).trim()
        : ''

    const isCash = instNum <= 1 || name.toLowerCase().includes('vista')
    const finalPermiteDividir = isCash ? permiteDividir : false
    const parsedSinalNum = Number(valorSinal) || 50

    const payload = {
      name: name.trim(),
      installments: isNaN(instNum) ? 1 : instNum,
      intervalo_dias: isNaN(daysNum) ? 30 : daysNum,
      tipo_intervalo: tipoIntervalo,
      intervalos_custom: finalCustomStr,
      formas_selecionadas: isCash ? formasSelecionadas : [],
      permite_dividir: finalPermiteDividir,
      tipo_sinal: finalPermiteDividir ? tipoSinal : 'percentual',
      valor_sinal: finalPermiteDividir ? parsedSinalNum : undefined,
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
                    {pm.tipo_intervalo === 'alternado' && pm.intervalos_custom ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#EDF4E9] text-[#2E7D32] font-semibold text-[11px]">
                        Alternado: {pm.intervalos_custom} dias
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#EDF4E9] text-[#3F6B37] font-semibold text-[11px]">
                        Fixo: a cada {pm.intervalo_dias || 30} dias
                      </span>
                    )}
                  </div>

                  {/* Demonstração rápida dos vencimentos */}
                  {(() => {
                    const offs = calculateInstallmentDayOffsets(pm)
                    if (offs.length <= 1) return null
                    const today = new Date()
                    const dates = calculateDueDatePreviews(today, offs)
                    return (
                      <div className="mt-1 pt-1 border-t border-[#EDF4E9]/60">
                        <span className="text-[10px] text-[#6E7A68] block mb-0.5">
                          Exemplo de vencimentos (base hoje):
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {dates.slice(0, 4).map((d, i) => (
                            <span
                              key={i}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F8FAF7] border border-[#E3EDE0] text-[#22301E]"
                            >
                              P{i + 1}: {formatDate2Digits(d)} (+{offs[i]}d)
                            </span>
                          ))}
                          {dates.length > 4 && (
                            <span className="text-[10px] text-[#6E7A68] self-center">
                              +{dates.length - 4} mais
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })()}
                  {/* Se tiver formas selecionadas (à vista) ou sinal dividido */}
                  {parseFormasSelecionadas(pm.formas_selecionadas).length > 0 && (
                    <div className="pt-1.5 border-t border-[#EDF4E9]/60">
                      <span className="text-[10px] text-[#6E7A68] block mb-1">Formas aceitas:</span>
                      <div className="flex flex-wrap gap-1">
                        {parseFormasSelecionadas(pm.formas_selecionadas).map((f, i) => (
                          <span
                            key={i}
                            className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#EDF4E9] text-[#2E7D32]"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {pm.permite_dividir && (
                    <div className="p-2 rounded-xl bg-[#F0F7EE] border border-[#CDE3C8] text-[11px] text-[#2E7D32]">
                      <span className="font-bold">Divisão ativada:</span>{' '}
                      {pm.tipo_sinal === 'valor'
                        ? `Sinal fixo de R$ ${(pm.valor_sinal || 0).toFixed(2)} + restante na retirada (2 vencimentos)`
                        : `Sinal de ${pm.valor_sinal || 50}% na data + restante na retirada (2 vencimentos)`}
                    </div>
                  )}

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
                    placeholder="0"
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

                {/* Seletor de Modo de Intervalo: Fixo vs Alternado (relevante para parcelados) */}
                {Number(installments) > 1 && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#22301E]">
                      Modo de Intervalo
                    </Label>
                    <div className="grid grid-cols-2 gap-2 h-11">
                      <button
                        type="button"
                        onClick={() => setTipoIntervalo('fixo')}
                        className={`rounded-xl text-xs font-semibold border transition-all ${
                          tipoIntervalo === 'fixo'
                            ? 'bg-[#E8F5E9] border-[#8FB887] text-[#2E7D32]'
                            : 'bg-white border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F8FAF7]'
                        }`}
                      >
                        Dias Fixos
                      </button>
                      <button
                        type="button"
                        onClick={() => setTipoIntervalo('alternado')}
                        className={`rounded-xl text-xs font-semibold border transition-all ${
                          tipoIntervalo === 'alternado'
                            ? 'bg-[#E8F5E9] border-[#8FB887] text-[#2E7D32]'
                            : 'bg-white border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F8FAF7]'
                        }`}
                      >
                        Dias Alternados
                      </button>
                    </div>
                    <p className="text-[11px] text-[#6E7A68]">
                      {tipoIntervalo === 'fixo' ? 'Ex: 30/30/30' : 'Ex: 7, 18, 35 dias'}
                    </p>
                  </div>
                )}
              </div>

              {/* ITEM 2: CONFIGURAÇÃO DE CONDIÇÕES À VISTA (FORMAS E PIX/SINAL DIVIDIDO) */}
              {(Number(installments) <= 1 || name.toLowerCase().includes('vista')) && (
                <div className="space-y-3 p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6]">
                  <div>
                    <Label className="text-xs font-bold text-[#22301E] block">
                      Formas de Pagamento Aceitas nesta Condição À Vista
                    </Label>
                    <p className="text-[11px] text-[#6E7A68]">
                      Selecione uma ou mais formas aceitas (Dinheiro, Cartão, Boleto, Link,
                      Transferência, Pix):
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {AVAILABLE_PAYMENT_TYPES.map((type) => {
                      const isSelected = formasSelecionadas.includes(type)
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setFormasSelecionadas((prev) => prev.filter((t) => t !== type))
                            } else {
                              setFormasSelecionadas((prev) => [...prev, type])
                            }
                          }}
                          className={`p-2.5 rounded-xl border text-xs font-semibold text-left transition-all flex items-center justify-between ${
                            isSelected
                              ? 'bg-[#E8F5E9] border-[#8FB887] text-[#2E7D32] shadow-xs'
                              : 'bg-white border-[#DCE8D6] text-[#556350] hover:bg-[#F4F8F2]'
                          }`}
                        >
                          <span>{type}</span>
                          <span
                            className={`h-4 w-4 rounded-full border flex items-center justify-center text-[10px] ${
                              isSelected
                                ? 'bg-[#2E7D32] border-[#2E7D32] text-white'
                                : 'border-[#C5DDC0] bg-white'
                            }`}
                          >
                            {isSelected ? '✓' : ''}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  {/* Flag: Permite dividir (sinal + restante na retirada) */}
                  <div className="pt-2 border-t border-[#E3EDE0] space-y-2">
                    <label className="flex items-start gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={permiteDividir}
                        onChange={(e) => setPermiteDividir(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-[#8FB887] text-[#2E7D32] focus:ring-[#5B8C51] accent-[#2E7D32]"
                      />
                      <div>
                        <span className="text-xs font-bold text-[#22301E] block">
                          Permite dividir (sinal + restante na retirada)
                        </span>
                        <span className="text-[11px] text-[#6E7A68] block">
                          Gera exatamente 2 vencimentos: sinal na data da proposta/OS e restante na
                          retirada/entrega.
                        </span>
                      </div>
                    </label>

                    {permiteDividir && (
                      <div className="p-3 bg-white rounded-xl border border-[#DCE8D6] space-y-2.5 animate-fade-in">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold text-[#22301E]">
                            Cálculo do Sinal
                          </Label>
                          <div className="flex rounded-lg border border-[#DCE8D6] overflow-hidden text-[11px]">
                            <button
                              type="button"
                              onClick={() => setTipoSinal('percentual')}
                              className={`px-2.5 py-1 font-semibold ${
                                tipoSinal === 'percentual'
                                  ? 'bg-[#2E7D32] text-white'
                                  : 'bg-white text-[#6E7A68]'
                              }`}
                            >
                              Percentual (%)
                            </button>
                            <button
                              type="button"
                              onClick={() => setTipoSinal('valor')}
                              className={`px-2.5 py-1 font-semibold ${
                                tipoSinal === 'valor'
                                  ? 'bg-[#2E7D32] text-white'
                                  : 'bg-white text-[#6E7A68]'
                              }`}
                            >
                              Valor Fixo (R$)
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <Label
                            htmlFor="sinalVal"
                            className="text-[11px] font-medium text-[#556350]"
                          >
                            {tipoSinal === 'percentual'
                              ? 'Percentual do sinal (%)'
                              : 'Valor do sinal (R$)'}{' '}
                            *
                          </Label>
                          <div className="relative">
                            <Input
                              id="sinalVal"
                              type="number"
                              min="1"
                              max={tipoSinal === 'percentual' ? '99' : undefined}
                              step="any"
                              value={valorSinal}
                              onChange={(e) => setValorSinal(e.target.value)}
                              placeholder={tipoSinal === 'percentual' ? '50' : '0,00'}
                              className={`h-9 text-xs rounded-xl border-[#DCE8D6] ${
                                formErrors.valorSinal ? 'border-[#C76A5A]' : ''
                              }`}
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#6E7A68]">
                              {tipoSinal === 'percentual' ? '%' : 'R$'}
                            </span>
                          </div>
                          {formErrors.valorSinal && (
                            <p className="text-[11px] text-[#C76A5A]">{formErrors.valorSinal}</p>
                          )}
                          <p className="text-[10px] text-[#6E7A68]">
                            {tipoSinal === 'percentual'
                              ? `Exemplo: 50% de sinal agora e os 50% restantes no momento da retirada.`
                              : `Exemplo: R$ ${valorSinal || '0'} de sinal na contratação e o saldo restante na entrega.`}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Configuração no Modo FIXO (para quando tiver mais de 1 parcela e não for à vista dividida) */}
              {Number(installments) > 1 && tipoIntervalo === 'fixo' ? (
                <div className="space-y-1.5 p-3 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6]">
                  <Label htmlFor="intervaloDias" className="text-xs font-semibold text-[#22301E]">
                    Dias Fixos entre Parcelas *
                  </Label>
                  <Input
                    id="intervaloDias"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="00"
                    value={intervaloDias}
                    onChange={(e) => setIntervaloDias(e.target.value)}
                    className={`h-10 rounded-xl border-[#DCE8D6] bg-white ${
                      formErrors.intervaloDias ? 'border-[#C76A5A]' : ''
                    }`}
                  />
                  {formErrors.intervaloDias && (
                    <p className="text-[11px] text-[#C76A5A] font-medium">
                      {formErrors.intervaloDias}
                    </p>
                  )}
                  <p className="text-[11px] text-[#6E7A68]">
                    A cada quantos dias vence a próxima parcela (ex.: 30, 15, 7 - padrão 30).
                  </p>
                </div>
              ) : (
                /* Configuração no Modo ALTERNADO */
                <div className="space-y-3 p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6]">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-xs font-semibold text-[#22301E] block">
                        Intervalos Customizados (Dias entre cada parcela)
                      </Label>
                      <p className="text-[11px] text-[#6E7A68]">
                        Informe a distância de cada parcela ou digite em lista separada por vírgula
                      </p>
                    </div>
                  </div>

                  {/* Entrada rápida em lista separada por vírgula */}
                  <div className="space-y-1">
                    <Label className="text-[11px] font-medium text-[#556350]">
                      Lista separada por vírgula:
                    </Label>
                    <Input
                      type="text"
                      placeholder="Ex.: 7, 18, 35"
                      value={intervalosCustom}
                      onChange={(e) => {
                        setIntervalosCustom(e.target.value)
                        const parsed = parseCustomIntervals(e.target.value)
                        if (parsed.length > 0) {
                          setCustomIntervalList(parsed)
                          if (Number(installments) < parsed.length) {
                            setInstallments(String(parsed.length))
                          }
                        }
                      }}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono"
                    />
                    {formErrors.intervalosCustom && (
                      <p className="text-[11px] text-[#C76A5A] font-medium">
                        {formErrors.intervalosCustom}
                      </p>
                    )}
                  </div>

                  {/* Campos individuais adicionáveis (+ adicionar intervalo) */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#22301E]">
                        Campos individuais de intervalo:
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleAddCustomIntervalItem}
                        className="h-7 px-2 text-xs text-[#3F6B37] hover:bg-[#EDF4E9] rounded-lg flex items-center gap-1"
                      >
                        <PlusCircle className="h-3.5 w-3.5" />+ Adicionar intervalo
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {customIntervalList.map((val, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-1.5 p-1.5 bg-white rounded-xl border border-[#DCE8D6]"
                        >
                          <span className="text-[10px] font-mono text-[#6E7A68] w-7 shrink-0 pl-1">
                            P{idx + 1}:
                          </span>
                          <Input
                            type="number"
                            min="1"
                            step="1"
                            value={val || ''}
                            onChange={(e) => handleUpdateCustomIntervalItem(idx, e.target.value)}
                            className="h-8 text-xs font-mono p-1 border-[#DCE8D6]"
                            placeholder="Dias"
                          />
                          <span className="text-[10px] text-[#6E7A68]">d</span>
                          {customIntervalList.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomIntervalItem(idx)}
                              className="text-gray-400 hover:text-[#C76A5A] p-0.5 rounded"
                              title="Remover intervalo"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Alternativa: Informar DATAS diretamente e o sistema calcula */}
                  <div className="pt-2 border-t border-[#E3EDE0] space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#5B8C51]" />
                      <Label className="text-[11px] font-semibold text-[#22301E]">
                        Calcular intervalo a partir de uma data futura:
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="date"
                        value={targetDateInput}
                        onChange={(e) => setTargetDateInput(e.target.value)}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleAddDateDirectly}
                        className="h-9 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold shrink-0"
                      >
                        Calcular & Adicionar
                      </Button>
                    </div>
                    <p className="text-[10px] text-[#6E7A68]">
                      Selecione a data de vencimento desejada e o sistema calcula automaticamente a
                      quantidade de dias até ela.
                    </p>
                  </div>
                </div>
              )}

              {/* CARD DE PRÉ-VISUALIZAÇÃO DAS DATAS DE VENCIMENTO RESULTANTES */}
              <div className="p-3.5 rounded-2xl bg-[#FCFDFC] border border-[#8FB887]/60 space-y-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-[#EDF4E9]">
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-[#5B8C51]" />
                    <span className="text-xs font-bold text-[#22301E] uppercase tracking-wide">
                      Pré-visualização das Datas de Vencimento
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px]">
                    <span className="text-[#6E7A68]">Base:</span>
                    <input
                      type="date"
                      value={baseDateStr}
                      onChange={(e) => setBaseDateStr(e.target.value)}
                      className="text-[11px] font-mono border border-[#DCE8D6] rounded-md px-1.5 py-0.5 bg-white text-[#22301E]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-h-48 overflow-y-auto">
                  {permiteDividir &&
                  (Number(installments) <= 1 || name.toLowerCase().includes('vista')) ? (
                    <>
                      <div className="p-2 rounded-xl bg-white border border-[#DCE8D6] flex items-center justify-between text-xs font-mono">
                        <span className="font-bold text-[#22301E]">
                          Sinal (
                          {tipoSinal === 'percentual'
                            ? `${valorSinal || 50}%`
                            : `R$ ${valorSinal || '0'}`}
                          ):
                        </span>
                        <div className="text-right">
                          <span className="font-bold text-[#2E7D32] block">
                            {formatDate2Digits(baseDateStr)}
                          </span>
                          <span className="text-[10px] text-[#6E7A68] font-normal block">
                            No ato / emissão
                          </span>
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-white border border-[#DCE8D6] flex items-center justify-between text-xs font-mono">
                        <span className="font-bold text-[#22301E]">Restante:</span>
                        <div className="text-right">
                          <span className="font-bold text-[#2E7D32] block">
                            {formatDate2Digits(baseDateStr)}
                          </span>
                          <span className="text-[10px] text-[#6E7A68] font-normal block">
                            Na entrega / retirada do serviço
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    previewDueDates.map((dueDate, idx) => {
                      const offset = previewOffsets[idx] || 0
                      return (
                        <div
                          key={idx}
                          className="p-2 rounded-xl bg-white border border-[#DCE8D6] flex items-center justify-between text-xs font-mono"
                        >
                          <span className="font-bold text-[#22301E]">
                            Parcela {String(idx + 1).padStart(2, '0')}:
                          </span>
                          <div className="text-right">
                            <span className="font-bold text-[#2E7D32] block">
                              {formatDate2Digits(dueDate)}
                            </span>
                            <span className="text-[10px] text-[#6E7A68] font-normal block">
                              +{offset} dias da emissão
                            </span>
                          </div>
                        </div>
                      )
                    })
                  )}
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
