import React, { useState, useEffect, useMemo, useRef } from 'react'
import {
  X,
  Plus,
  ArrowRightLeft,
  FileText,
  UploadCloud,
  CheckCircle2,
  Trash2,
  Calendar,
  AlertCircle,
  Clock,
  Check,
  ChevronDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import {
  formatProposalOfficialNumber,
  type ServiceProposalModel,
  type ProposalItem,
  type ProposalInstallment,
  type ProposalAttachmentItem,
  type ServiceProposalStatus,
} from '@/services/serviceProposals'
import type { ClientModel } from '@/services/clients'
import type { ItemModel } from '@/services/items'
import { getServiceOrders, type ServiceOrderModel } from '@/services/serviceOrders'

export const PRODUCTION_TYPES = [
  'Corte a Laser Chapa',
  'Corte a Plasma HD',
  'Hidrojato',
  'Guilhotina Industrial',
  'Dobra CNC Especializada',
  'Dobra de Tubos',
  'Calandragem de Chapas',
  'Calhas e Rufos Sob Medida',
  'Solda Laser / TIG / MAG',
  'Usinagem Pesada CNC',
  'Montagem e Estruturas Metálicas',
]

interface PropostaServicoModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  proposal: ServiceProposalModel | null
  clients: ClientModel[]
  catalogItems: ItemModel[]
  onSave: (payload: Partial<ServiceProposalModel>) => Promise<void>
  onOpenServiceOrder?: (orderNumber: string) => void
}

export function PropostaServicoModal({
  open,
  onOpenChange,
  proposal,
  clients,
  catalogItems,
  onSave,
  onOpenServiceOrder,
}: PropostaServicoModalProps) {
  // Dados do Cabeçalho & Documento
  const [officialNumber, setOfficialNumber] = useState('PS nº 1/26')
  const [clientId, setClientId] = useState('')
  const [issueDate, setIssueDate] = useState('')
  const [refOrderNumber, setRefOrderNumber] = useState('')
  const [deliveryForecast, setDeliveryForecast] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [serviceType, setServiceType] = useState('Corte a Laser Chapa')
  const [status, setStatus] = useState<ServiceProposalStatus>('rascunho')
  const [authorizationStatus, setAuthorizationStatus] = useState('Autorizado à Vista')

  // Itens da Proposta
  const [items, setItems] = useState<ProposalItem[]>([])

  // Condição de Pagamento
  const [paymentTerm, setPaymentTerm] = useState('30/60/90')

  // Parcelas Calculadas
  const [installments, setInstallments] = useState<ProposalInstallment[]>([])

  // Anexos
  const [attachmentTab, setAttachmentTab] = useState<'drawings' | 'fiscal'>('drawings')
  const [attachments, setAttachments] = useState<ProposalAttachmentItem[]>([])

  // Lista de Ordens de Serviço existentes para o botão "Abrir OS"
  const [availableOrders, setAvailableOrders] = useState<ServiceOrderModel[]>([])
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Carrega OSs existentes para permitir autocompletar e abrir
  useEffect(() => {
    if (open) {
      getServiceOrders()
        .then(setAvailableOrders)
        .catch(() => {})
    }
  }, [open])

  // Inicializa ou reseta formulário
  useEffect(() => {
    if (!open) return

    const todayStr = new Date().toISOString().slice(0, 10)
    const in10Days = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10)
    const in20Days = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10)

    if (proposal) {
      setOfficialNumber(formatProposalOfficialNumber(proposal.number))
      setClientId(proposal.client || '')
      setIssueDate(
        proposal.issue_date
          ? proposal.issue_date.slice(0, 10)
          : proposal.created
            ? proposal.created.slice(0, 10)
            : todayStr,
      )
      setRefOrderNumber(proposal.ref_order_number || '')
      setDeliveryForecast(
        proposal.delivery_forecast ? proposal.delivery_forecast.slice(0, 10) : in20Days,
      )
      setValidUntil(proposal.valid_until ? proposal.valid_until.slice(0, 10) : in10Days)
      setServiceType(proposal.service_type || 'Corte a Laser Chapa')
      setStatus(proposal.status || 'rascunho')
      setPaymentTerm(proposal.payment_term || '30/60/90')

      // Itens
      if (Array.isArray(proposal.items) && proposal.items.length > 0) {
        setItems(proposal.items)
      } else {
        setItems([
          {
            name: 'Corte a laser de peças estruturais sob medida',
            quantity: 1,
            unitPrice: proposal.total || 0,
            subtotal: proposal.total || 0,
          },
        ])
      }

      // Anexos
      if (Array.isArray(proposal.attachments_data) && proposal.attachments_data.length > 0) {
        setAttachments(proposal.attachments_data)
      } else {
        setAttachments([
          {
            id: 'att-1',
            name: 'Desenho_Tecnico_Pecas.dxf',
            size: 420000,
            category: 'drawings',
            uploadedAt: todayStr,
          },
          {
            id: 'att-2',
            name: 'Especificacao_Material_Inox.pdf',
            size: 185000,
            category: 'drawings',
            uploadedAt: todayStr,
          },
        ])
      }

      // Status de autorização
      const clientObj = clients.find((c) => c.id === proposal.client)
      if (proposal.authorization_status) {
        setAuthorizationStatus(proposal.authorization_status)
      } else if (clientObj?.billing_released) {
        setAuthorizationStatus('Faturamento Liberado')
      } else {
        setAuthorizationStatus('Autorizado à Vista')
      }
    } else {
      // Nova proposta
      const yearSuffix = new Date().getFullYear().toString().slice(-2)
      setOfficialNumber(`PS nº 1/${yearSuffix}`)
      setClientId(clients[0]?.id || '')
      setIssueDate(todayStr)
      setRefOrderNumber('')
      setDeliveryForecast(in20Days)
      setValidUntil(in10Days)
      setServiceType('Corte a Laser Chapa')
      setStatus('rascunho')
      setPaymentTerm('30/60/90')
      setAuthorizationStatus('Autorizado à Vista')

      // Itens zerados/vazios conforme diretriz
      setItems([
        {
          name: '',
          quantity: 1,
          unitPrice: 0,
          subtotal: 0,
        },
      ])

      setAttachments([])
    }
  }, [open, proposal, clients])

  // Ajusta status de autorização quando cliente muda
  useEffect(() => {
    if (!clientId) return
    const selClient = clients.find((c) => c.id === clientId)
    if (selClient) {
      if (selClient.billing_released) {
        setAuthorizationStatus('Faturamento Liberado')
      } else {
        setAuthorizationStatus('Autorizado à Vista')
      }
    }
  }, [clientId, clients])

  // Cálculo do total somando os subtotais dos itens
  const totalAmount = useMemo(() => {
    return items.reduce((acc, it) => acc + (Number(it.subtotal) || 0), 0)
  }, [items])

  // Parse da condição de pagamento (dias separados por barra ou A Vista)
  const paymentDaysInfo = useMemo(() => {
    const raw = (paymentTerm || '').trim()
    if (!raw) {
      return { isCash: true, days: [0], text: 'À Vista', count: 1 }
    }

    const lower = raw.toLowerCase()
    if (lower.includes('vista') || lower === '0' || lower === 'a vista' || lower === 'à vista') {
      return { isCash: true, days: [0], text: 'À Vista', count: 1 }
    }

    // Procura números separados por / ou espaço ou vírgula
    const matches = raw.match(/\d+/g)
    if (matches && matches.length > 0) {
      const days = matches.map((m) => parseInt(m, 10)).filter((n) => !isNaN(n))
      if (days.length > 0) {
        return {
          isCash: false,
          days,
          text: `faturado ${days.join('/')}`,
          count: days.length,
        }
      }
    }

    return { isCash: true, days: [0], text: 'À Vista', count: 1 }
  }, [paymentTerm])

  // Recalcular as parcelas automaticamente
  useEffect(() => {
    const baseDate = issueDate ? new Date(issueDate) : new Date()
    const { isCash, days, count } = paymentDaysInfo

    if (isCash || count <= 1) {
      // 1 parcela única
      const d = new Date(baseDate)
      const dayOffset = days[0] || 0
      d.setDate(d.getDate() + dayOffset)
      const singleInstallment: ProposalInstallment = {
        number: 1,
        label: 'Parcela única',
        discount: 0,
        amount: totalAmount,
        dueDate: d.toISOString().slice(0, 10),
        status: 'Pendente',
      }
      setInstallments([singleInstallment])
      return
    }

    // Múltiplas parcelas: divide o total igualmente
    const partAmount = Math.round((totalAmount / count) * 100) / 100
    const newInstallments: ProposalInstallment[] = days.map((dayNum, idx) => {
      const d = new Date(baseDate)
      d.setDate(d.getDate() + dayNum)

      // Corrige centavos na última parcela
      const currentAmount =
        idx === days.length - 1
          ? Math.max(0, Math.round((totalAmount - partAmount * (count - 1)) * 100) / 100)
          : partAmount

      return {
        number: idx + 1,
        label: `Parcela ${String(idx + 1).padStart(2, '0')} de ${String(count).padStart(2, '0')}`,
        discount: 0,
        amount: currentAmount,
        dueDate: d.toISOString().slice(0, 10),
        status: 'Pendente',
      }
    })

    setInstallments(newInstallments)
  }, [issueDate, totalAmount, paymentDaysInfo])

  // Manipuladores de itens
  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        name: '',
        quantity: 1,
        unitPrice: 0,
        subtotal: 0,
      },
    ])
  }

  const handleUpdateItem = (index: number, field: keyof ProposalItem, value: string | number) => {
    setItems((prev) => {
      const copy = [...prev]
      const cur = { ...copy[index] }

      if (field === 'name') {
        cur.name = String(value)
      } else if (field === 'quantity') {
        const q = typeof value === 'string' ? parseFloat(value) || 0 : Number(value)
        cur.quantity = q
        cur.subtotal = Math.round(q * (cur.unitPrice || 0) * 100) / 100
      } else if (field === 'unitPrice') {
        const p =
          typeof value === 'string' ? parseFloat(value.replace(',', '.')) || 0 : Number(value)
        cur.unitPrice = p
        cur.subtotal = Math.round((cur.quantity || 0) * p * 100) / 100
      } else if (field === 'itemId') {
        cur.itemId = String(value)
        const cat = catalogItems.find((ci) => ci.id === value)
        if (cat) {
          cur.name = cat.name
          cur.unit = cat.unit
          if (cat.price) {
            cur.unitPrice = cat.price
            cur.subtotal = Math.round((cur.quantity || 1) * cat.price * 100) / 100
          }
        }
      }

      copy[index] = cur
      return copy
    })
  }

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index))
  }

  // Ações nas parcelas
  const handleToggleInstallmentStatus = (index: number) => {
    setInstallments((prev) => {
      const copy = [...prev]
      const cur = copy[index]
      const nextStatus = cur.status === 'Pendente' ? 'Baixado' : 'Pendente'
      copy[index] = { ...cur, status: nextStatus }
      return copy
    })
  }

  // Manipulação de Anexos
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const mappedCategory = attachmentTab === 'fiscal' ? 'fiscal_orders' : 'drawings'

    const newItems: ProposalAttachmentItem[] = Array.from(files).map((f) => ({
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: f.name,
      size: f.size,
      category: mappedCategory,
      uploadedAt: new Date().toISOString().slice(0, 10),
    }))

    setAttachments((prev) => [...prev, ...newItems])
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id))
  }

  // Abertura de Ordem de Serviço vinculada
  const handleOpenReferencedOrder = () => {
    if (!refOrderNumber.trim()) return
    if (onOpenServiceOrder) {
      onOpenServiceOrder(refOrderNumber.trim())
    } else {
      window.location.href = `/ordens-servico?q=${encodeURIComponent(refOrderNumber.trim())}`
    }
  }

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setSaving(true)
    try {
      const payload: Partial<ServiceProposalModel> = {
        number: officialNumber,
        client: clientId,
        status,
        service_type: serviceType,
        ref_order_number: refOrderNumber.trim(),
        issue_date: issueDate ? new Date(issueDate).toISOString() : undefined,
        delivery_forecast: deliveryForecast ? new Date(deliveryForecast).toISOString() : undefined,
        valid_until: validUntil ? new Date(validUntil).toISOString() : undefined,
        payment_term: paymentTerm.trim(),
        authorization_status: authorizationStatus,
        items,
        total: totalAmount,
        installments_data: installments,
        attachments_data: attachments,
      }

      await onSave(payload)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  const formatBRL = (val?: number) =>
    (val || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const formatDateBR = (iso?: string) => {
    if (!iso) return '-'
    try {
      const d = new Date(iso)
      if (isNaN(d.getTime())) return iso
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    } catch {
      return iso
    }
  }

  const filteredAttachments = attachments.filter((a) =>
    attachmentTab === 'fiscal'
      ? a.category === 'fiscal_orders' || (a.category as string) === 'fiscal'
      : a.category === 'drawings',
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl w-[96vw] max-h-[94vh] p-0 overflow-hidden rounded-3xl border border-[#DCE8D6] bg-[#FCFDFB] text-[#22301E] shadow-[0_20px_60px_rgba(34,48,30,0.18)]">
        {/* CABEÇALHO DO FORMULÁRIO */}
        <div className="px-6 sm:px-8 py-5 border-b border-[#E3EDE0] bg-white flex items-start justify-between gap-4 sticky top-0 z-20">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-serif italic font-bold text-xl sm:text-2xl text-[#22301E] tracking-tight">
                Proposta de Serviço (PS) — {officialNumber}
              </h2>
            </div>
            <p className="text-xs text-[#6E7A68] mt-0.5">Layout técnico ampliado e padronizado</p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Badge de situação (verde estilo "✓ Autorizado à Vista" do print) */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7]/80 shadow-[0_1px_3px_rgba(46,125,50,0.1)]">
              <Check className="h-3.5 w-3.5 stroke-[3]" />
              <span>{authorizationStatus}</span>
            </div>

            {/* Botão fechar */}
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-8 w-8 rounded-xl flex items-center justify-center text-[#6E7A68] hover:text-[#22301E] hover:bg-[#F0F5EE] transition-colors border border-[#DCE8D6]"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* CORPO DO FORMULÁRIO (Rolagem interna) */}
        <div className="p-6 sm:p-8 space-y-6 overflow-y-auto max-h-[calc(94vh-140px)] text-xs text-[#22301E]">
          {/* SEÇÃO 1: DADOS DO DOCUMENTO */}
          <div className="space-y-3">
            {/* Linha 1: Numeração Oficial + Cliente + Data de Emissão */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              {/* Numeração Oficial (somente leitura) */}
              <div className="md:col-span-3 space-y-1.5">
                <Label className="text-[11px] font-semibold text-[#445240]">
                  Numeração Oficial
                </Label>
                <div className="h-10 px-3.5 rounded-xl bg-[#F4F7F2] border border-[#DCE8D6] flex items-center font-bold text-sm text-[#22301E]">
                  {officialNumber}
                </div>
              </div>

              {/* Cliente */}
              <div className="md:col-span-5 space-y-1.5">
                <Label className="text-[11px] font-semibold text-[#445240]">Cliente *</Label>
                <Select value={clientId} onValueChange={setClientId}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-medium focus:ring-[#5B8C51]">
                    <SelectValue placeholder="Selecione o cliente..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6] max-h-60">
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id} className="text-xs">
                        {c.name} {c.billing_released ? '✓ (Liberado)' : '• (À vista)'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Data de Emissão */}
              <div className="md:col-span-4 space-y-1.5">
                <Label className="text-[11px] font-semibold text-[#445240]">Data de Emissão</Label>
                <div className="relative">
                  <Input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs pr-9"
                  />
                  <Calendar className="h-4 w-4 text-[#8FB887] absolute right-3 top-3 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Linha 2: Ref. OS nº (com botão Abrir OS) + Previsão de Entrega + Tipo de Produção */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              {/* Ref. OS nº com botão Abrir OS */}
              <div className="md:col-span-4 space-y-1.5">
                <Label className="text-[11px] font-semibold text-[#445240]">Ref. OS nº</Label>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    placeholder="OS nº 0/00"
                    value={refOrderNumber}
                    onChange={(e) => setRefOrderNumber(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleOpenReferencedOrder}
                    disabled={!refOrderNumber.trim()}
                    className="h-10 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] font-semibold text-[11px] flex items-center gap-1 shrink-0"
                    title="Abrir Ordem de Serviço vinculada"
                  >
                    <span>Abrir OS</span>
                    <ArrowRightLeft className="h-3.5 w-3.5 text-[#5B8C51]" />
                  </Button>
                </div>
              </div>

              {/* Previsão de Entrega */}
              <div className="md:col-span-4 space-y-1.5">
                <Label className="text-[11px] font-semibold text-[#445240]">
                  Previsão de Entrega
                </Label>
                <div className="relative">
                  <Input
                    type="date"
                    value={deliveryForecast}
                    onChange={(e) => setDeliveryForecast(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs pr-9"
                  />
                  <Calendar className="h-4 w-4 text-[#8FB887] absolute right-3 top-3 pointer-events-none" />
                </div>
              </div>

              {/* Situação de Liberação com Badges coloridas (substituindo Tipo de Produção na Linha 2) */}
              <div className="md:col-span-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-semibold text-[#445240]">
                    Situação de Liberação
                  </Label>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      authorizationStatus === 'Faturamento Liberado'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 font-extrabold'
                        : authorizationStatus === 'Autorizado à Vista'
                          ? 'bg-amber-100 text-amber-800 border border-amber-300 font-semibold'
                          : authorizationStatus === 'Bloqueado por Débito'
                            ? 'bg-red-100 text-red-700 border border-red-300 font-bold'
                            : 'bg-amber-50 text-amber-900 border border-amber-200'
                    }`}
                  >
                    {authorizationStatus || 'Aguardando Financeiro'}
                  </span>
                </div>
                <Select value={authorizationStatus} onValueChange={setAuthorizationStatus}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-medium focus:ring-[#5B8C51]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    <SelectItem value="Faturamento Liberado">
                      <span className="font-extrabold text-emerald-700">
                        ● Faturamento Liberado
                      </span>
                    </SelectItem>
                    <SelectItem value="Autorizado à Vista">
                      <span className="font-semibold text-amber-700">● Autorizado à Vista</span>
                    </SelectItem>
                    <SelectItem value="Aguardando Financeiro">
                      <span className="text-amber-800">● Aguardando Financeiro</span>
                    </SelectItem>
                    <SelectItem value="Bloqueado por Débito">
                      <span className="font-bold text-red-600">● Bloqueado por Débito</span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Linha compacta: Validade da Proposta & Status Comercial */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 pt-1">
              <div className="md:col-span-6 space-y-1.5">
                <Label className="text-[11px] font-semibold text-[#445240]">
                  Validade da Proposta
                </Label>
                <div className="relative">
                  <Input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs pr-9"
                  />
                  <Calendar className="h-4 w-4 text-[#8FB887] absolute right-3 top-3 pointer-events-none" />
                </div>
              </div>

              <div className="md:col-span-6 space-y-1.5">
                <Label className="text-[11px] font-semibold text-[#445240]">Status Comercial</Label>
                <Select value={status} onValueChange={(v: any) => setStatus(v)}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    <SelectItem value="rascunho">Rascunho</SelectItem>
                    <SelectItem value="enviada">Enviada ao Cliente</SelectItem>
                    <SelectItem value="aceita">Aceita / Aprovada</SelectItem>
                    <SelectItem value="recusada">Recusada</SelectItem>
                    <SelectItem value="vencida">Vencida</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* SEÇÃO 2: ITENS E SERVIÇOS DISCRIMINADOS */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="font-serif italic font-bold text-base text-[#22301E]">
                Itens e Serviços Discriminados
              </h3>
              <Button
                type="button"
                onClick={handleAddItem}
                className="h-8 px-3 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-[11px] font-semibold flex items-center gap-1 shadow-sm"
              >
                <Plus className="h-3.5 w-3.5" />+ Inserir Item
              </Button>
            </div>

            {/* Tabela de itens com scroll se necessário */}
            <div className="border border-[#DCE8D6] rounded-2xl bg-white overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#556350] font-semibold">
                      <th className="py-3 px-4 w-[48%]">Descrição do Item / Serviço</th>
                      <th className="py-3 px-3 w-[16%] text-center">Quantidade</th>
                      <th className="py-3 px-3 w-[18%] text-right">Valor Unitário</th>
                      <th className="py-3 px-3 w-[18%] text-right">Subtotal</th>
                      <th className="py-3 px-3 w-12 text-center"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F5EE]">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[#6E7A68]">
                          Nenhum item inserido. Clique em "+ Inserir Item" para adicionar peças ou
                          serviços.
                        </td>
                      </tr>
                    ) : (
                      items.map((item, index) => (
                        <tr key={index} className="hover:bg-[#FAFCF9] transition-colors">
                          <td className="py-2.5 px-4">
                            <div className="space-y-1">
                              <Input
                                type="text"
                                placeholder="Descrição detalhada da peça, chapa ou serviço..."
                                value={item.name}
                                onChange={(e) => handleUpdateItem(index, 'name', e.target.value)}
                                className="h-9 rounded-xl border-[#DCE8D6] text-xs bg-white"
                              />
                              {/* Sugestão opcional a partir do catálogo */}
                              {catalogItems.length > 0 && (
                                <div className="flex items-center gap-1.5 text-[10px] text-[#6E7A68]">
                                  <span>ou vincular catálogo:</span>
                                  <select
                                    value={item.itemId || ''}
                                    onChange={(e) =>
                                      handleUpdateItem(index, 'itemId', e.target.value)
                                    }
                                    className="text-[10px] bg-transparent border-0 underline text-[#3F6B37] cursor-pointer focus:outline-none"
                                  >
                                    <option value="">Selecione...</option>
                                    {catalogItems.map((ci) => (
                                      <option key={ci.id} value={ci.id}>
                                        {ci.name} ({ci.unit}) - {formatBRL(ci.price)}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}
                            </div>
                          </td>

                          <td className="py-2.5 px-3">
                            <Input
                              type="number"
                              step="any"
                              min="0"
                              placeholder="0"
                              value={item.quantity}
                              onChange={(e) => handleUpdateItem(index, 'quantity', e.target.value)}
                              className="h-9 rounded-xl border-[#DCE8D6] text-xs text-center bg-white font-mono"
                            />
                          </td>

                          <td className="py-2.5 px-3 text-right">
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="0,00"
                              value={item.unitPrice}
                              onChange={(e) => handleUpdateItem(index, 'unitPrice', e.target.value)}
                              className="h-9 rounded-xl border-[#DCE8D6] text-xs text-right bg-white font-mono"
                            />
                          </td>

                          <td className="py-2.5 px-3 text-right font-bold text-[#22301E] font-mono whitespace-nowrap">
                            {formatBRL(item.subtotal)}
                          </td>

                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(index)}
                              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#C76A5A] hover:bg-[#FDF0EE] transition-colors mx-auto"
                              title="Remover linha"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* SEÇÃO 3: CONDIÇÃO DE PAGAMENTO E TOTAL */}
          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              {/* Condição de Pagamento */}
              <div className="md:col-span-6 space-y-1.5">
                <Label className="text-[11px] font-semibold text-[#445240]">
                  Condição de Pagamento (digite dias separados por barra: ex 30/60/90 ou A Vista)
                </Label>
                <Input
                  type="text"
                  placeholder="00/00/00"
                  value={paymentTerm}
                  onChange={(e) => setPaymentTerm(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono font-medium"
                />
              </div>

              {/* Valor Total do Documento */}
              <div className="md:col-span-6 space-y-1.5">
                <Label className="text-[11px] font-semibold text-[#445240]">
                  Valor Total do Documento
                </Label>
                <div className="h-10 px-4 rounded-xl bg-white border border-[#DCE8D6] flex items-center justify-between shadow-inner">
                  <span className="text-[11px] text-[#6E7A68] font-medium">Total Geral</span>
                  <span className="font-bold text-base text-[#2E7D32] font-mono">
                    {formatBRL(totalAmount)}
                  </span>
                </div>
              </div>
            </div>

            {/* Faixa informativa em tom verde-claro orgânico (no print OS era azul-claro) */}
            <div className="p-3 rounded-2xl bg-[#EDF4E9] border border-[#D3E4CD] text-[#2D5326] text-xs flex items-center gap-2">
              <span className="font-mono font-semibold">
                {paymentDaysInfo.text} — nº de parcelas: {paymentDaysInfo.count} • quantidade de
                dias: {paymentDaysInfo.days.join(' ')}
              </span>
            </div>
          </div>

          {/* SEÇÃO 4: DESMEMBRAMENTO AUTOMÁTICO DAS PARCELAS */}
          <div className="space-y-3 pt-2">
            <h4 className="font-serif italic font-bold text-sm text-[#22301E]">
              Desmembramento Automático das Parcelas:
            </h4>

            <div className="border border-[#DCE8D6] rounded-2xl bg-white overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68] uppercase tracking-wider text-[10px]">
                      <th className="py-3 px-4 w-16 font-semibold">NÚMERO</th>
                      <th className="py-3 px-4 font-semibold">PARCELA</th>
                      <th className="py-3 px-4 font-semibold">DESCONTO</th>
                      <th className="py-3 px-4 font-semibold">VALOR COBRADO</th>
                      <th className="py-3 px-4 font-semibold">VENCIMENTO</th>
                      <th className="py-3 px-4 font-semibold text-center">STATUS</th>
                      <th className="py-3 px-4 font-semibold text-center w-28">AÇÕES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F5EE]">
                    {installments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-[#6E7A68]">
                          Nenhuma parcela calculada. Informe itens e condição de pagamento.
                        </td>
                      </tr>
                    ) : (
                      installments.map((inst, idx) => (
                        <tr key={idx} className="hover:bg-[#FAFCF9] transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-[#22301E]">
                            {inst.number}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-[#22301E]">{inst.label}</td>
                          <td className="py-3.5 px-4 font-mono text-[#6E7A68]">
                            {formatBRL(inst.discount)}
                          </td>
                          <td className="py-3.5 px-4 font-mono font-bold text-[#22301E]">
                            {formatBRL(inst.amount)}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[#445240]">
                            {formatDateBR(inst.dueDate)}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {inst.status === 'Baixado' || inst.status === 'Pago' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7]">
                                Baixado
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF8E6] text-[#A66C06] border border-[#FCE19D]">
                                Pendente
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="flex flex-col gap-1 items-center justify-center">
                              <button
                                type="button"
                                onClick={() => handleToggleInstallmentStatus(idx)}
                                className="h-6 px-3 rounded-md text-[10px] font-bold bg-[#3F6B37] text-white hover:bg-[#2E5028] transition-colors shadow-sm"
                              >
                                {inst.status === 'Baixado' ? 'Reabrir' : 'Baixa'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* SEÇÃO 5: ANEXOS DO DOCUMENTO */}
          <div className="space-y-3 pt-2">
            <h4 className="font-serif italic font-bold text-base text-[#22301E]">
              Anexos do Documento
            </h4>

            {/* Abas */}
            <div className="flex border-b border-[#DCE8D6] gap-6 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAttachmentTab('drawings')}
                className={`pb-2.5 transition-colors border-b-2 -mb-px flex items-center gap-1.5 ${
                  attachmentTab === 'drawings'
                    ? 'border-[#3F6B37] text-[#3F6B37]'
                    : 'border-transparent text-[#6E7A68] hover:text-[#22301E]'
                }`}
              >
                Desenhos Clientes ou Gerados (dxf/dwg/zip)
              </button>
              <button
                type="button"
                onClick={() => setAttachmentTab('fiscal')}
                className={`pb-2.5 transition-colors border-b-2 -mb-px flex items-center gap-1.5 ${
                  attachmentTab === 'fiscal'
                    ? 'border-[#3F6B37] text-[#3F6B37]'
                    : 'border-transparent text-[#6E7A68] hover:text-[#22301E]'
                }`}
              >
                Nota Fiscal / XML / Boletos
              </button>
            </div>

            {/* Lista de chips de arquivos anexados */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {filteredAttachments.length === 0 ? (
                <p className="text-[11px] text-[#6E7A68] italic py-1">
                  Nenhum arquivo anexado nesta categoria.
                </p>
              ) : (
                filteredAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F4F7F2] border border-[#DCE8D6] text-xs text-[#22301E] group"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                    <span className="font-mono text-[11px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att.id)}
                      className="text-[#6E7A68] hover:text-[#C76A5A] ml-0.5 p-0.5 transition-colors"
                      title="Remover anexo"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Botão + Anexar Arquivo */}
            <div className="pt-1">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={handleFileUpload}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                className="h-8 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-[11px] font-semibold flex items-center gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />+ Anexar Arquivo
              </Button>
            </div>
          </div>
        </div>

        {/* RODAPÉ DO FORMULÁRIO */}
        <div className="px-6 sm:px-8 py-4 border-t border-[#E3EDE0] bg-white flex items-center justify-end gap-3 sticky bottom-0 z-20">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-10 px-5 rounded-2xl border-[#DCE8D6] text-xs font-semibold hover:bg-[#F8FAF7]"
          >
            Cancelar
          </Button>

          <Button
            type="button"
            disabled={saving}
            onClick={() => handleSave()}
            className="h-10 px-6 rounded-2xl bg-[#3F6B37] hover:bg-[#2E5028] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(63,107,55,0.25)] flex items-center gap-2"
          >
            {saving ? 'Salvando Documento...' : 'Salvar Documento'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
