import { useState, useEffect } from 'react'
import {
  CreditCard,
  Plus,
  Search,
  Trash2,
  Edit2,
  Copy,
  Layers,
  Banknote,
  Calendar,
  ChevronDown,
  Settings2,
  Clock,
  ArrowRight,
  PlusCircle,
  X,
  Printer,
  ChevronUp,
  LayoutGrid,
  List,
  Loader2,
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  getPaymentMethods,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod,
  updatePaymentMethodsOrder,
  type PaymentMethodModel,
  type PaymentIntervalType,
  AVAILABLE_PAYMENT_TYPES,
  formatPaymentMethodLabel,
  parseCustomIntervals,
  parseFormasSelecionadas,
  parseFormasAvista,
  parseFormasFaturado,
  calculateInstallmentDayOffsets,
  calculateSingleDueDate,
  calculateDueDatePreviews,
  getNextPaymentMethodSortOrder,
  formatVencimentoUnicoLabel,
} from '@/services/paymentMethods'
import { formatDate2Digits } from '@/lib/formatters'
import { useToast } from '@/hooks/use-toast'
import { SimplePdfDocument, loadImageAsRgbBytes } from '@/lib/simplePdfEngine'
import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { ExportDataButton } from '@/components/ExportDataButton'
import type { ExportColumn } from '@/lib/exportUtils'
import {
  FormaPagamentoImportModal,
  type FormaPagamentoImportRow,
} from '@/components/FormaPagamentoImportModal'

export default function FormasPagamento() {
  const { toast } = useToast()
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodModel[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Modal de criação / edição
  const [formOpen, setFormOpen] = useState(false)
  const [editingMethod, setEditingMethod] = useState<PaymentMethodModel | null>(null)
  const [saving, setSaving] = useState(false)
  const [copyingId, setCopyingId] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)
  const [viewMode, setViewMode] = useState<'card' | 'list'>(() => {
    try {
      const saved = localStorage.getItem('mrt_payment_methods_view')
      return saved === 'list' ? 'list' : 'card'
    } catch {
      return 'card'
    }
  })
  const [generatingPdf, setGeneratingPdf] = useState(false)

  const handleToggleViewMode = (mode: 'card' | 'list') => {
    setViewMode(mode)
    try {
      localStorage.setItem('mrt_payment_methods_view', mode)
    } catch (e) {
      // Ignora falha de storage
    }
  }

  // Campos do formulário
  const [name, setName] = useState('')
  const [installments, setInstallments] = useState<string>('1')
  const [intervaloDias, setIntervaloDias] = useState<string>('30')
  const [tipoIntervalo, setTipoIntervalo] = useState<PaymentIntervalType>('fixo')
  const [intervalosCustom, setIntervalosCustom] = useState<string>('')
  const [customIntervalList, setCustomIntervalList] = useState<number[]>([7, 18, 35])
  // Formas de pagamento selecionadas (Dinheiro, Cartão de Crédito, Cartão de Débito, Link, Transferência, Pix)
  const [formasSelecionadas, setFormasSelecionadas] = useState<string[]>([])
  // 0.0.766: quitação POR PARCELA — formas aceitas por tipo de trecho
  const [formasAvista, setFormasAvista] = useState<string[]>([])
  const [formasFaturado, setFormasFaturado] = useState<string[]>([])
  const toggleFormaAvista = (type: string) =>
    setFormasAvista((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    )
  const toggleFormaFaturado = (type: string) =>
    setFormasFaturado((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    )
  // 0.0.769: ADICIONAR / EDITAR / EXCLUIR formas em cada grupo de "aceitas por tipo de parcela"
  const FORMA_GROUP_LABEL: Record<'avista' | 'faturado', string> = {
    avista: 'À VISTA (SINAL / ENTRADA)',
    faturado: 'FATURADO (BOLETO / PRAZO)',
  }
  const getFormasGrupo = (group: 'avista' | 'faturado') =>
    group === 'avista' ? formasAvista : formasFaturado
  const openFormaGroupDialog = (group: 'avista' | 'faturado', mode: 'add' | 'edit' | 'delete') => {
    const list = getFormasGrupo(group)
    const current = list.length > 0 ? list[list.length - 1] : ''
    setFormaGroupDialog({ mode, group })
    setFormaGroupSelected(mode === 'add' ? '' : current)
    setFormaGroupValue(mode === 'add' ? '' : current)
    setFormaGroupError('')
  }
  const handleFormaGroupSelectedChange = (value: string) => {
    setFormaGroupSelected(value)
    setFormaGroupValue(value)
    setFormaGroupError('')
  }
  const handleSaveFormaGroupDialog = () => {
    if (!formaGroupDialog) return
    const { mode, group } = formaGroupDialog
    const list = getFormasGrupo(group)
    const setter = group === 'avista' ? setFormasAvista : setFormasFaturado

    if (mode === 'delete') {
      if (!formaGroupSelected) {
        setFormaGroupError('Selecione a forma que deseja excluir.')
        return
      }
      setter(list.filter((v) => v !== formaGroupSelected))
      toast({
        title: 'Forma removida do grupo',
        description: `"${formaGroupSelected}" saiu do grupo. Salve o cadastro para gravar.`,
      })
      setFormaGroupDialog(null)
      return
    }

    const value = formaGroupValue.trim()
    if (!value) {
      setFormaGroupError('Informe o nome da forma de pagamento.')
      return
    }
    const duplicado = list.some(
      (v) =>
        v.toLowerCase() === value.toLowerCase() && (mode === 'add' || v !== formaGroupSelected),
    )
    if (duplicado) {
      setFormaGroupError('Esta forma já está na lista deste grupo.')
      return
    }
    if (mode === 'add') {
      setter([...list, value])
      toast({
        title: 'Forma adicionada ao grupo',
        description: `"${value}" entrou na lista. Salve o cadastro para gravar.`,
      })
    } else {
      setter(list.map((v) => (v === formaGroupSelected ? value : v)))
      toast({
        title: 'Forma atualizada',
        description: `"${formaGroupSelected}" passou a "${value}". Salve o cadastro para gravar.`,
      })
    }
    setFormaGroupDialog(null)
  }
  // Flag de divisão de sinal + restante para condição À Vista
  const [permiteDividir, setPermiteDividir] = useState<boolean>(false)
  const [tipoSinal, setTipoSinal] = useState<'percentual' | 'valor'>('percentual')
  const [valorSinal, setValorSinal] = useState<string>('50')
  // Data base para pré-visualização (padrão hoje)
  const [baseDateStr, setBaseDateStr] = useState<string>(() =>
    new Date().toISOString().slice(0, 10),
  )
  // 0.0.757: vencimento único (parcela única) — dias corridos OU dia fixo do mês
  const [vencimentoDias, setVencimentoDias] = useState<string>('')
  const [diaFixoMes, setDiaFixoMes] = useState<string>('')
  const [targetDateInput, setTargetDateInput] = useState<string>('')
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({})
  // 0.0.756: seção avançada (intervalos, formas aceitas, sinal, pré-visualização) começa recolhida
  const [advancedOpen, setAdvancedOpen] = useState(false)
  // 0.0.769: diálogo de adicionar/editar/excluir forma em um grupo por tipo de parcela
  const [formaGroupDialog, setFormaGroupDialog] = useState<null | {
    mode: 'add' | 'edit' | 'delete'
    group: 'avista' | 'faturado'
  }>(null)
  const [formaGroupSelected, setFormaGroupSelected] = useState('')
  const [formaGroupValue, setFormaGroupValue] = useState('')
  const [formaGroupError, setFormaGroupError] = useState('')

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
    // 0.0.766: quitação por parcela também começa limpa no cadastro
    setFormasAvista([])
    setFormasFaturado([])
    setPermiteDividir(false)
    setTipoSinal('percentual')
    setValorSinal('50')
    setBaseDateStr(new Date().toISOString().slice(0, 10))
    setVencimentoDias('')
    setDiaFixoMes('')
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
    setFormasAvista(parseFormasAvista(method.formas_avista))
    setFormasFaturado(parseFormasFaturado(method.formas_faturado))
    setPermiteDividir(Boolean(method.permite_dividir))
    setTipoSinal(method.tipo_sinal === 'valor' ? 'valor' : 'percentual')
    setValorSinal(
      method.valor_sinal !== undefined && method.valor_sinal !== null
        ? String(method.valor_sinal)
        : '50',
    )
    setBaseDateStr(new Date().toISOString().slice(0, 10))
    setVencimentoDias(
      method.vencimento_dias !== undefined && method.vencimento_dias !== null
        ? String(method.vencimento_dias)
        : '',
    )
    setDiaFixoMes(
      method.dia_fixo_mes !== undefined && method.dia_fixo_mes !== null
        ? String(method.dia_fixo_mes)
        : '',
    )
    setTargetDateInput('')
    setFormErrors({})
    setFormOpen(true)
  }

  const handleDuplicate = async (source: PaymentMethodModel) => {
    try {
      setCopyingId(source.id)
      const baseName = (source.name || 'FORMA DE PAGAMENTO').trim().toUpperCase()
      const copyName = baseName.startsWith('CÓPIA DE ')
        ? `CÓPIA DE ${baseName.replace(/^CÓPIA DE\s+/i, '')}`
        : `CÓPIA DE ${baseName}`

      // 0.0.757: sempre pergunta ao SERVIDOR o próximo sort_order (max + 10),
      // para a cópia ir ao fim da lista mesmo com filtros/registros fora do cache local
      const nextSort = await getNextPaymentMethodSortOrder()

      const payload = {
        name: copyName,
        installments: source.installments ?? 1,
        intervalo_dias: source.intervalo_dias ?? 30,
        tipo_intervalo: source.tipo_intervalo ?? 'fixo',
        intervalos_custom: source.intervalos_custom ?? '',
        formas_selecionadas: parseFormasSelecionadas(source.formas_selecionadas),
        formas_avista: parseFormasAvista(source.formas_avista),
        formas_faturado: parseFormasFaturado(source.formas_faturado),
        permite_dividir: Boolean(source.permite_dividir),
        tipo_sinal: source.tipo_sinal ?? 'percentual',
        valor_sinal: source.valor_sinal ?? 50,
        vencimento_dias: Number(source.vencimento_dias) || undefined,
        dia_fixo_mes: Number(source.dia_fixo_mes) || undefined,
        sort_order: nextSort,
      }

      const created = await createPaymentMethod(payload)
      toast({
        title: 'FORMA COPIADA',
        description: `"${created.name}" FOI CRIADA COM SUCESSO E ABERTA PARA EDIÇÃO.`,
      })

      // Recarrega lista e abre a cópia para edição imediata
      await loadData(search)
      openEditModal(created)
    } catch (err: any) {
      console.error('Erro ao copiar forma de pagamento:', err)
      toast({
        title: 'ERRO AO COPIAR',
        description: err?.message || 'NÃO FOI POSSÍVEL DUPLICAR A FORMA DE PAGAMENTO.',
        variant: 'destructive',
      })
    } finally {
      setCopyingId(null)
    }
  }

  const handleMoveOrder = async (index: number, direction: 'up' | 'down') => {
    if (reordering) return
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= paymentMethods.length) return

    const newItems = [...paymentMethods]
    const temp = newItems[index]
    newItems[index] = newItems[targetIndex]
    newItems[targetIndex] = temp

    // Otimista
    setPaymentMethods(newItems)
    setReordering(true)

    try {
      const orderedIds = newItems.map((m) => m.id)
      await updatePaymentMethodsOrder(orderedIds)
      toast({
        title: 'ORDEM ATUALIZADA',
        description: 'A ORDENAÇÃO DAS FORMAS DE PAGAMENTO FOI SALVA.',
      })
    } catch (err: any) {
      console.error('Erro ao reordenar:', err)
      toast({
        title: 'ERRO AO REORDENAR',
        description: err?.message || 'NÃO FOI POSSÍVEL SALVAR A NOVA ORDEM.',
        variant: 'destructive',
      })
      await loadData(search)
    } finally {
      setReordering(false)
    }
  }

  // 0.0.758: condição à vista que usa divisão sinal+retirada dispensa o vencimento único
  // (os 2 vencimentos já vêm da divisão: sinal na emissão + restante na retirada)
  const isCashConditionWithDivision = (isCash: boolean, dividir: boolean) => isCash && dividir

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'Nome da forma de pagamento é obrigatório.'
    }
    const instNum = Number(installments)
    if (installments && (isNaN(instNum) || instNum < 1 || !Number.isInteger(instNum))) {
      errs.installments = 'Quantidade de parcelas deve ser um número inteiro maior ou igual a 1.'
    }
    // 0.0.757: vencimento único (1 parcela) — dias corridos OU dia fixo do mês.
    // Pelo menos um dos dois deve estar informado (o backend grava o que vier).
    const vencDiasNum = parseInt(vencimentoDias, 10)
    const diaFixoNum = parseInt(diaFixoMes, 10)
    const isCashCondition = instNum <= 1 || name.toLowerCase().includes('vista')
    // 0.0.758: vencimento único obrigatório só quando a condição NÃO é à vista com sinal dividido
    // (a divisão já tem os 2 vencimentos: sinal na data + restante na retirada)
    const temVencimento =
      (!isNaN(vencDiasNum) && vencDiasNum > 0 && vencDiasNum <= 365) ||
      (!isNaN(diaFixoNum) && diaFixoNum >= 1 && diaFixoNum <= 31)
    if (
      instNum === 1 &&
      !isCashConditionWithDivision(isCashCondition, permiteDividir) &&
      !temVencimento
    ) {
      errs.vencimento =
        'Informe o vencimento da parcela única: dias corridos (ex.: 28) ou dia fixo do mês (ex.: 10).'
    }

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

  // Determina o intervalo real entre sinal e restante ou entre parcelas para o preview
  const getIntervalStepDays = () => {
    const days = parseInt(intervaloDias, 10)
    if (!isNaN(days) && days > 0) return days
    if (customIntervalList.length > 0 && customIntervalList[0] > 0) return customIntervalList[0]
    return 30
  }

  // Cálculo de pré-visualização reativo (atualiza em tempo real enquanto edita)
  const previewData = () => {
    const instNum = Math.max(1, parseInt(installments, 10) || 1)
    const isAlt = tipoIntervalo === 'alternado'
    const daysNum = parseInt(intervaloDias, 10) || 30
    const custStr = intervalosCustom || customIntervalList.join(', ')
    const base = new Date(`${baseDateStr}T12:00:00`)

    // 0.0.758: preview considera o vencimento único (dias corridos / dia fixo) para 1 parcela
    const offsets = calculateInstallmentDayOffsets(
      {
        installments: instNum,
        intervalo_dias: daysNum,
        tipo_intervalo: tipoIntervalo,
        intervalos_custom: isAlt ? custStr : undefined,
        vencimento_dias: parseInt(vencimentoDias, 10) || undefined,
        dia_fixo_mes: parseInt(diaFixoMes, 10) || undefined,
      },
      base,
    )

    const dueDates = calculateDueDatePreviews(base, offsets)

    // Para divisão de sinal + restante: data do restante somando intervalo real
    const stepDays = getIntervalStepDays()
    const restanteDate = new Date(base.getTime())
    restanteDate.setDate(restanteDate.getDate() + stepDays)

    return {
      offsets,
      dueDates,
      stepDays,
      restanteDate,
    }
  }

  const {
    offsets: previewOffsets,
    dueDates: previewDueDates,
    stepDays: previewStepDays,
    restanteDate: previewRestanteDate,
  } = previewData()

  const handlePrintPdf = async () => {
    try {
      setGeneratingPdf(true)
      const companyProfile = await getCompanyProfile()

      let logoObj: { rgbBytes: Uint8Array; width: number; height: number } | null = null
      const logoUrl = getCompanyLogoUrl(companyProfile)
      if (logoUrl) {
        try {
          logoObj = await loadImageAsRgbBytes(logoUrl)
        } catch (e) {
          console.warn('Não foi possível carregar o logo para o PDF:', e)
          logoObj = null
        }
      }

      const doc = new SimplePdfDocument()
      const marginX = 36
      const contentWidth = doc.pageWidth - marginX * 2
      let currentY = 36

      const COLOR_BLUE: [number, number, number] = [0x20 / 255, 0x70 / 255, 0xa0 / 255]
      const COLOR_DARK: [number, number, number] = [0x22 / 255, 0x30 / 255, 0x1e / 255]
      const COLOR_MUTED: [number, number, number] = [0x6e / 255, 0x7a / 255, 0x68 / 255]
      const COLOR_BORDER: [number, number, number] = [0xdc / 255, 0xe8 / 255, 0xd6 / 255]
      const COLOR_BG_LIGHT: [number, number, number] = [0xf8 / 255, 0xfa / 255, 0xf7 / 255]

      const drawHeader = () => {
        const headerHeight = 65
        doc.drawRect({
          x: marginX,
          y: currentY,
          width: contentWidth,
          height: headerHeight,
          fillColor: [1, 1, 1],
        })

        if (logoObj) {
          const targetW = 60
          const targetH = (logoObj.height / logoObj.width) * targetW
          doc.drawImage({
            x: marginX,
            y: currentY + 2,
            width: targetW,
            height: Math.min(targetH, 48),
            imgWidth: logoObj.width,
            imgHeight: logoObj.height,
            rgbBytes: logoObj.rgbBytes,
          })
        } else {
          doc.drawRect({
            x: marginX,
            y: currentY + 2,
            width: 44,
            height: 44,
            fillColor: COLOR_BLUE,
          })
          doc.drawText({
            text: 'MB',
            x: marginX + 11,
            y: currentY + 30,
            fontSize: 16,
            font: 'F2',
            color: [1, 1, 1],
          })
        }

        const textStartX = marginX + (logoObj ? 68 : 52)
        const legalName = (companyProfile?.legal_name || 'MRT BUSMAR').toUpperCase()
        doc.drawText({
          text: legalName,
          x: textStartX,
          y: currentY + 14,
          fontSize: 13,
          font: 'F2',
          color: COLOR_DARK,
        })

        doc.drawText({
          text: 'SOLUÇÃO EM CORTE E DOBRA',
          x: textStartX,
          y: currentY + 26,
          fontSize: 8.5,
          font: 'F1',
          color: COLOR_BLUE,
        })

        const formatAddr = (profile?: typeof companyProfile | null) => {
          if (!profile) return ''
          const parts: string[] = []
          let street = profile.address?.trim() || ''
          if (profile.number?.trim()) {
            street = street ? `${street}, ${profile.number.trim()}` : profile.number.trim()
          }
          if (profile.complement?.trim()) {
            street = street ? `${street} - ${profile.complement.trim()}` : profile.complement.trim()
          }
          if (street) parts.push(street)
          if (profile.neighborhood?.trim()) parts.push(profile.neighborhood.trim())
          const cityState = [profile.city?.trim(), profile.state?.trim()]
            .filter(Boolean)
            .join(' - ')
          if (cityState) parts.push(cityState)
          if (profile.postal_code?.trim()) parts.push(`CEP ${profile.postal_code.trim()}`)
          return parts.join(' · ').toUpperCase()
        }

        const addr = formatAddr(companyProfile)
        if (addr) {
          doc.drawText({
            text: addr.slice(0, 85),
            x: textStartX,
            y: currentY + 38,
            fontSize: 7,
            font: 'F1',
            color: COLOR_MUTED,
          })
        }

        const companyCnpj = companyProfile?.cnpj?.trim() || '04.567.056/0001-83'
        const companyPhone = companyProfile?.whatsapp?.trim() || companyProfile?.phone?.trim() || ''
        const contactLine = [`CNPJ: ${companyCnpj}`, companyPhone ? `TEL: ${companyPhone}` : '']
          .filter(Boolean)
          .join(' · ')
          .toUpperCase()

        if (contactLine) {
          doc.drawText({
            text: contactLine.slice(0, 85),
            x: textStartX,
            y: currentY + 48,
            fontSize: 7,
            font: 'F1',
            color: COLOR_MUTED,
          })
        }

        const rightBoxW = 170
        const rightBoxX = marginX + contentWidth - rightBoxW
        doc.drawRect({
          x: rightBoxX,
          y: currentY + 2,
          width: rightBoxW,
          height: 44,
          fillColor: COLOR_BG_LIGHT,
          strokeColor: COLOR_BLUE,
          lineWidth: 1,
        })

        doc.drawText({
          text: 'FORMAS DE PAGAMENTO',
          x: rightBoxX + 10,
          y: currentY + 16,
          fontSize: 8.5,
          font: 'F2',
          color: COLOR_BLUE,
        })

        const nowStr = formatDate2Digits(new Date().toISOString())
        doc.drawText({
          text: `DATA: ${nowStr}`,
          x: rightBoxX + 10,
          y: currentY + 29,
          fontSize: 8,
          font: 'F1',
          color: COLOR_DARK,
        })

        doc.drawText({
          text: `REGISTROS: ${paymentMethods.length}${search ? ' (FILTRADO)' : ''}`,
          x: rightBoxX + 10,
          y: currentY + 40,
          fontSize: 7.5,
          font: 'F1',
          color: COLOR_MUTED,
        })

        currentY += headerHeight
        doc.drawLine({
          x1: marginX,
          y1: currentY,
          x2: marginX + contentWidth,
          y2: currentY,
          color: COLOR_BLUE,
          lineWidth: 1.5,
        })
        currentY += 12
      }

      const colX = {
        ordem: marginX + 6,
        nome: marginX + 38,
        parcelas: marginX + 220,
        intervalo: marginX + 290,
        detalhes: marginX + 395,
      }

      const drawTableHeaders = () => {
        doc.drawRect({
          x: marginX,
          y: currentY,
          width: contentWidth,
          height: 18,
          fillColor: COLOR_BG_LIGHT,
          strokeColor: COLOR_BORDER,
          lineWidth: 0.5,
        })

        doc.drawText({
          text: 'ORDEM',
          x: colX.ordem,
          y: currentY + 12,
          fontSize: 7,
          font: 'F2',
          color: COLOR_BLUE,
        })
        doc.drawText({
          text: 'NOME / CONDIÇÃO',
          x: colX.nome,
          y: currentY + 12,
          fontSize: 7,
          font: 'F2',
          color: COLOR_BLUE,
        })
        doc.drawText({
          text: 'PARCELAS',
          x: colX.parcelas,
          y: currentY + 12,
          fontSize: 7,
          font: 'F2',
          color: COLOR_BLUE,
        })
        doc.drawText({
          text: 'INTERVALO',
          x: colX.intervalo,
          y: currentY + 12,
          fontSize: 7,
          font: 'F2',
          color: COLOR_BLUE,
        })
        doc.drawText({
          text: 'DETALHES / REGRA',
          x: colX.detalhes,
          y: currentY + 12,
          fontSize: 7,
          font: 'F2',
          color: COLOR_BLUE,
        })

        currentY += 18
      }

      drawHeader()
      drawTableHeaders()

      const rowH = 18
      for (let i = 0; i < paymentMethods.length; i++) {
        const pm = paymentMethods[i]
        if (currentY + rowH > doc.pageHeight - 40) {
          doc.addPage()
          currentY = 36
          drawHeader()
          drawTableHeaders()
        }

        const isOdd = i % 2 === 1
        if (isOdd) {
          doc.drawRect({
            x: marginX,
            y: currentY,
            width: contentWidth,
            height: rowH,
            fillColor: [0xfc / 255, 0xfd / 255, 0xfc / 255],
          })
        }

        doc.drawLine({
          x1: marginX,
          y1: currentY + rowH,
          x2: marginX + contentWidth,
          y2: currentY + rowH,
          color: COLOR_BORDER,
          lineWidth: 0.3,
        })

        // Ordem
        const orderStr = `#${i + 1}`
        doc.drawText({
          text: orderStr,
          x: colX.ordem,
          y: currentY + 11.5,
          fontSize: 7,
          font: 'F2',
          color: COLOR_BLUE,
        })

        // Nome
        const nomeStr = (pm.name || '-').toUpperCase().slice(0, 38)
        doc.drawText({
          text: nomeStr,
          x: colX.nome,
          y: currentY + 11.5,
          fontSize: 7,
          font: 'F2',
          color: COLOR_DARK,
        })

        // Parcelas
        const instStr =
          pm.installments && pm.installments > 1
            ? `${String(pm.installments).padStart(2, '0')}X`
            : '01X (À VISTA)'
        doc.drawText({
          text: instStr,
          x: colX.parcelas,
          y: currentY + 11.5,
          fontSize: 7,
          font: 'F1',
          color: COLOR_DARK,
        })

        // Intervalo
        let intervalStr = 'FIXO: 30D'
        if (pm.tipo_intervalo === 'alternado' && pm.intervalos_custom) {
          intervalStr = `ALT: ${pm.intervalos_custom}D`
        } else if (pm.intervalo_dias) {
          intervalStr = `FIXO: ${pm.intervalo_dias}D`
        }
        doc.drawText({
          text: intervalStr.slice(0, 18),
          x: colX.intervalo,
          y: currentY + 11.5,
          fontSize: 6.5,
          font: 'F1',
          color: COLOR_MUTED,
        })

        // Detalhes
        let detailsStr = '-'
        if (pm.permite_dividir) {
          detailsStr =
            pm.tipo_sinal === 'valor'
              ? `DIVISÃO: R$ ${Number(pm.valor_sinal || 0).toFixed(2)} + RETIRADA`
              : `DIVISÃO: ${pm.valor_sinal || 50}% + RETIRADA`
        } else {
          const formas = parseFormasSelecionadas(pm.formas_selecionadas)
          if (formas.length > 0) {
            detailsStr = formas.join(', ')
          } else {
            detailsStr = formatPaymentMethodLabel(pm)
          }
        }
        doc.drawText({
          text: detailsStr.toUpperCase().slice(0, 32),
          x: colX.detalhes,
          y: currentY + 11.5,
          fontSize: 6.5,
          font: 'F1',
          color: COLOR_DARK,
        })

        currentY += rowH
      }

      const pdfBytes = doc.buildPdf()
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `FORMAS_DE_PAGAMENTO_${new Date().toISOString().slice(0, 10)}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 3000)

      toast({
        title: 'PDF GERADO',
        description: 'LISTA DE FORMAS DE PAGAMENTO GERADA COM SUCESSO.',
      })
    } catch (err: any) {
      console.error('Erro ao gerar PDF das formas de pagamento:', err)
      toast({
        title: 'ERRO AO GERAR PDF',
        description: err?.message || 'NÃO FOI POSSÍVEL GERAR O PDF.',
        variant: 'destructive',
      })
    } finally {
      setGeneratingPdf(false)
    }
  }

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

    // 0.0.757: vencimento único da parcela única — dias corridos OU dia fixo do mês.
    // Fluxo 2→1 parcela: ao voltar para 1, grava só o vencimento único (limpa intervalos).
    const singleVencDias = parseInt(vencimentoDias, 10)
    const singleDiaFixo = parseInt(diaFixoMes, 10)
    const temVencDias = !isNaN(singleVencDias) && singleVencDias > 0 && singleVencDias <= 365
    const temDiaFixo = !isNaN(singleDiaFixo) && singleDiaFixo >= 1 && singleDiaFixo <= 31

    const payload: Parameters<typeof createPaymentMethod>[0] = {
      name: name.trim(),
      installments: isNaN(instNum) ? 1 : instNum,
      intervalo_dias: isNaN(daysNum) ? 30 : daysNum,
      tipo_intervalo: tipoIntervalo,
      intervalos_custom: finalCustomStr,
      formas_selecionadas: isCash ? formasSelecionadas : [],
      formas_avista: formasAvista,
      formas_faturado: formasFaturado,
      permite_dividir: finalPermiteDividir,
      tipo_sinal: finalPermiteDividir ? tipoSinal : 'percentual',
      valor_sinal: finalPermiteDividir ? parsedSinalNum : undefined,
      vencimento_dias: instNum === 1 && temVencDias ? singleVencDias : undefined,
      dia_fixo_mes: instNum === 1 && temDiaFixo ? singleDiaFixo : undefined,
      ...(editingMethod ? {} : { sort_order: await getNextPaymentMethodSortOrder() }),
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

  // ===== EXPORTAR .XLSX / CSV (0.0.754) =====
  // Colunas reais da collection payment_methods (NÃO existem campos active/pessoal):
  // STATUS é derivado de installments (PARCELADA / À VISTA). Descrição legível via
  // buildPaymentDescription, com o mesmo rótulo de exibição do cadastro.
  const exportColumns: ExportColumn<PaymentMethodModel>[] = [
    { header: 'NOME', key: 'name' },
    { header: 'DESCRIÇÃO', formatter: (pm) => buildPaymentDescription(pm) },
    {
      header: 'STATUS',
      formatter: (pm) => (Number(pm.installments) > 1 ? 'PARCELADA' : 'À VISTA'),
    },
  ]

  const buildPaymentDescription = (pm: PaymentMethodModel): string => {
    const parts: string[] = []
    const inst = Number(pm.installments) || 1

    if (pm.permite_dividir) {
      parts.push(
        pm.tipo_sinal === 'valor'
          ? `DIVISÃO: SINAL R$ ${Number(pm.valor_sinal || 0).toFixed(2)} + RESTANTE NA RETIRADA`
          : `DIVISÃO: SINAL ${pm.valor_sinal || 50}% + RESTANTE NA RETIRADA`,
      )
    } else if (inst > 1) {
      if (pm.tipo_intervalo === 'alternado' && pm.intervalos_custom) {
        parts.push(
          `${String(inst).padStart(2, '0')}X — INTERVALOS ALTERNADOS (DIAS): ${pm.intervalos_custom}`,
        )
      } else {
        parts.push(`${String(inst).padStart(2, '0')}X — A CADA ${pm.intervalo_dias || 30} DIAS`)
      }
    } else {
      const singleLabel = formatVencimentoUnicoLabel(pm)
      if (singleLabel) {
        // 0.0.758: parcela única com vencimento (dias corridos ou dia fixo)
        parts.push(`À VISTA — ${singleLabel}`)
      } else {
        const formas = parseFormasSelecionadas(pm.formas_selecionadas)
        if (formas.length > 0) {
          parts.push(`À VISTA — FORMAS ACEITAS: ${formas.join(', ')}`)
        } else {
          parts.push('À VISTA')
        }
      }
    }

    return parts.join(' · ')
  }

  // ===== IMPORTAR .XLSX (0.0.754) =====
  // Mesmo padrão dos demais cadastros: criação via createPaymentMethod, mapeamento
  // inverso do export (a pré-visualização/dedupe já acontece no modal).
  const handleImportConfirm = async (
    rows: FormaPagamentoImportRow[],
  ): Promise<{ imported: number; failed: number; errors?: string[] }> => {
    let imported = 0
    const failed: string[] = []
    // 0.0.757: parte do próximo sort_order do SERVIDOR (max + 10), não do cache local
    let nextSort = await getNextPaymentMethodSortOrder()

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      try {
        await createPaymentMethod({
          name: row.name,
          installments: row.installments,
          intervalo_dias: row.intervalo_dias,
          tipo_intervalo: row.tipo_intervalo,
          intervalos_custom: '',
          formas_selecionadas: [],
          formas_avista: [],
          formas_faturado: [],
          permite_dividir: row.permite_dividir,
          tipo_sinal: row.tipo_sinal,
          valor_sinal: row.valor_sinal,
          sort_order: nextSort,
        })
        nextSort += 10
        imported++
      } catch (err: any) {
        console.error('[FORMAS-IMPORT] Erro ao gravar linha:', row?.name, err)
        failed.push(`${row?.name || 'LINHA SEM NOME'}: ${err?.message || 'ERRO DESCONHECIDO'}`)
      }
    }

    return { imported, failed: failed.length, errors: failed }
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
      {/* Top Banner — Padrão Azul MRT Busmar (#2070A0) idêntico ao Financeiro */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-5 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white border border-white/30 uppercase">
              Condições Comerciais & Faturamento
            </span>
            <span className="text-[11px] text-white/80 uppercase font-semibold">
              FORMAS DE PAGAMENTO · MRT BUSMAR
            </span>
          </div>
          <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-white mt-0.5 uppercase">
            Formas de Pagamento
          </h1>
          <p className="text-[11px] sm:text-xs text-white/90 mt-0.5 max-w-2xl">
            Cadastre as condições de pagamento autorizadas e a quantidade de parcelas. Essas opções
            alimentam automaticamente a lista suspensa na ficha cadastral de Pessoa Jurídica com
            faturamento liberado.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Exportar .xlsx (NOME/DESCRIÇÃO/STATUS) das formas listadas */}
          <ExportDataButton
            headerAction
            columns={exportColumns}
            data={paymentMethods}
            filename="formas-de-pagamento"
          />

          {/* Importar .xlsx com pré-visualização (padrão GmpeImportPreviewModal) — botão só-ícone (0.0.807) */}
          <FormaPagamentoImportModal
            headerAction
            onConfirm={handleImportConfirm}
            onSuccess={() => loadData(search)}
          />

          <Button
            onClick={openCreateModal}
            variant="outline"
            className={HEADER_BTN_CLASS}
            style={HEADER_BTN_STYLE}
          >
            <Plus className="h-4 w-4 text-white" />
            <span>CADASTRAR FORMA DE PAGAMENTO</span>
          </Button>
        </div>
      </div>

      {/* Barra de Filtro / Busca com Botão de Impressão e Alternador Balão/Lista */}
      <div className="bg-white rounded-2xl p-3 sm:p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(32,112,160,0.04)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
          <Input
            type="text"
            placeholder="BUSCA COMPLETA: FORMA DE PAGAMENTO..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-none shadow-none focus-visible:ring-0 text-xs sm:text-sm h-9 p-0 bg-transparent uppercase"
          />
          {search && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSearch('')}
              className="text-xs text-[#6E7A68] hover:text-[#22301E] h-7 px-2 uppercase"
            >
              LIMPAR
            </Button>
          )}

          {/* ÍCONE DE IMPRESSORA AO LADO DA CAIXA DE BUSCA */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePrintPdf}
                  disabled={generatingPdf || paymentMethods.length === 0}
                  className="h-9 px-3 rounded-xl border-[#2070A0]/30 text-[#2070A0] hover:bg-[#2070A0]/10 hover:border-[#2070A0] text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  {generatingPdf ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Printer className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline">IMPRIMIR</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent className="text-[11px] font-semibold uppercase bg-[#22301E] text-white">
                IMPRIMIR FORMAS DE PAGAMENTO (PDF)
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* ALTERNADOR DE VISUALIZAÇÃO: BALÃO (CARDS) VS LISTA (TABELA) */}
        <div className="flex items-center gap-1 bg-[#F0F6FA] p-1 rounded-xl border border-[#DCE8D6]">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleToggleViewMode('card')}
                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                    viewMode === 'card'
                      ? 'bg-white text-[#2070A0] shadow-sm font-bold border border-[#DCE8D6]'
                      : 'text-[#6E7A68] hover:text-[#22301E]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">BALÃO</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent className="text-[11px] font-semibold uppercase bg-[#22301E] text-white">
                VISUALIZAÇÃO EM BALÕES (CARDS)
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleToggleViewMode('list')}
                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                    viewMode === 'list'
                      ? 'bg-white text-[#2070A0] shadow-sm font-bold border border-[#DCE8D6]'
                      : 'text-[#6E7A68] hover:text-[#22301E]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">LISTA</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent className="text-[11px] font-semibold uppercase bg-[#22301E] text-white">
                VISUALIZAÇÃO EM LISTA (TABELA)
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Listagem */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#2070A0] border-t-transparent mx-auto mb-2" />
          <p className="text-xs text-[#6E7A68]">Carregando formas de pagamento...</p>
        </div>
      ) : paymentMethods.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#DCE8D6]">
          <Layers className="h-12 w-12 text-[#7FB3D8] mx-auto mb-3" />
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
            className="h-10 px-5 rounded-2xl bg-[#2070A0] hover:bg-[#185B84] text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Cadastrar Forma de Pagamento
          </Button>
        </div>
      ) : viewMode === 'card' ? (
        /* VISUALIZAÇÃO EM BALÕES (CARDS) */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {paymentMethods.map((pm, idx) => (
            <div
              key={pm.id}
              className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(32,112,160,0.04)] hover:shadow-[0_6px_22px_rgba(32,112,160,0.08)] transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-3 pb-3 border-b border-[#EDF4FA]">
                  {/* CONTROLE DE ORDEM (SUBIR / DESCER) */}
                  <div className="flex flex-col items-center justify-center gap-0.5 shrink-0 bg-[#F0F6FA] p-1 rounded-xl border border-[#DCE8D6]/70">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => handleMoveOrder(idx, 'up')}
                            disabled={idx === 0 || reordering}
                            className="p-1 rounded hover:bg-white text-[#2070A0] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                          SUBIR ORDEM
                        </TooltipContent>
                      </Tooltip>

                      <span className="text-[9px] font-mono font-bold text-[#6E7A68]">
                        #{idx + 1}
                      </span>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => handleMoveOrder(idx, 'down')}
                            disabled={idx === paymentMethods.length - 1 || reordering}
                            className="p-1 rounded hover:bg-white text-[#2070A0] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                          DESCER ORDEM
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>

                  <div className="h-10 w-10 rounded-2xl bg-[#EDF4FA] text-[#185B84] flex items-center justify-center font-bold text-base border border-[#7FB3D8]/40 shrink-0">
                    <Banknote className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-sm text-[#22301E] uppercase truncate">
                      {pm.name}
                    </h3>
                    <p className="text-[11px] text-[#6E7A68] uppercase">
                      {pm.installments && pm.installments > 1
                        ? `${String(pm.installments).padStart(2, '0')} PARCELAS`
                        : '01 PARCELA (À VISTA)'}
                    </p>
                  </div>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-xl bg-[#F0F6FA] text-[#2070A0] text-xs font-bold border border-[#2070A0]/20 shrink-0">
                    {String(pm.installments || 1).padStart(2, '0')}X
                  </span>
                </div>

                <div className="py-3 text-xs text-[#4A5545] space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[11px] text-[#6E7A68] uppercase">INTERVALO:</span>
                    {pm.tipo_intervalo === 'alternado' && pm.intervalos_custom ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#EDF4FA] text-[#185B84] font-semibold text-[11px] uppercase">
                        ALTERNADO: {pm.intervalos_custom} DIAS
                      </span>
                    ) : formatVencimentoUnicoLabel(pm) ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#EDF4FA] text-[#185B84] font-semibold text-[11px] uppercase">
                        VENCE EM {formatVencimentoUnicoLabel(pm)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#EDF4FA] text-[#185B84] font-semibold text-[11px] uppercase">
                        FIXO: A CADA {pm.intervalo_dias || 30} DIAS
                      </span>
                    )}
                  </div>

                  {/* Demonstração rápida dos vencimentos */}
                  {(() => {
                    const offs = calculateInstallmentDayOffsets(pm)
                    // 0.0.758: parcela única com vencimento (28 DD etc.) também mostra o exemplo
                    if (offs.length <= 1 && (offs[0] || 0) <= 0) return null
                    const today = new Date()
                    const dates = calculateDueDatePreviews(today, offs)
                    return (
                      <div className="mt-1 pt-1 border-t border-[#EDF4FA]/60">
                        <span className="text-[10px] text-[#6E7A68] block mb-0.5 uppercase">
                          EXEMPLO DE VENCIMENTOS (BASE HOJE):
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {dates.slice(0, 4).map((d, i) => (
                            <span
                              key={i}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F6F9FB] border border-[#D8E8F4] text-[#22301E]"
                            >
                              P{i + 1}: {formatDate2Digits(d)} (+{offs[i]}d)
                            </span>
                          ))}
                          {dates.length > 4 && (
                            <span className="text-[10px] text-[#6E7A68] self-center uppercase">
                              +{dates.length - 4} MAIS
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })()}

                  {/* 0.0.766: formas aceitas por tipo de parcela (quitação por parcela) */}
                  {(parseFormasAvista(pm.formas_avista).length > 0 ||
                    parseFormasFaturado(pm.formas_faturado).length > 0) && (
                    <div className="pt-1.5 border-t border-[#EDF4FA]/60 space-y-1.5">
                      {parseFormasAvista(pm.formas_avista).length > 0 && (
                        <div>
                          <span className="text-[10px] text-[#6E7A68] block mb-1 uppercase">
                            À VISTA (SINAL):
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {parseFormasAvista(pm.formas_avista).map((f, i) => (
                              <span
                                key={i}
                                className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#EDF4FA] text-[#185B84] uppercase"
                              >
                                {f}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {parseFormasFaturado(pm.formas_faturado).length > 0 && (
                        <div>
                          <span className="text-[10px] text-[#6E7A68] block mb-1 uppercase">
                            FATURADO:
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {parseFormasFaturado(pm.formas_faturado).map((f, i) => (
                              <span
                                key={i}
                                className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#EFF6FC] text-[#185B84] uppercase"
                              >
                                {f}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Se tiver formas selecionadas (à vista) ou sinal dividido */}
                  {parseFormasSelecionadas(pm.formas_selecionadas).length > 0 && (
                    <div className="pt-1.5 border-t border-[#EDF4FA]/60">
                      <span className="text-[10px] text-[#6E7A68] block mb-1 uppercase">
                        FORMAS ACEITAS:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {parseFormasSelecionadas(pm.formas_selecionadas).map((f, i) => (
                          <span
                            key={i}
                            className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#EDF4FA] text-[#185B84] uppercase"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {pm.permite_dividir && (
                    <div className="p-2 rounded-xl bg-[#EFF6FC] border border-[#BFDBF0] text-[11px] text-[#185B84] uppercase">
                      <span className="font-bold">DIVISÃO ATIVADA:</span>{' '}
                      {pm.tipo_sinal === 'valor'
                        ? `SINAL FIXO DE R$ ${(pm.valor_sinal || 0).toFixed(2)} + RESTANTE NA RETIRADA (2 VENCIMENTOS)`
                        : `SINAL DE ${pm.valor_sinal || 50}% NA DATA + RESTANTE NA RETIRADA (2 VENCIMENTOS)`}
                    </div>
                  )}

                  <div>
                    <p className="text-[11px] text-[#6E7A68] uppercase">
                      EXIBIÇÃO NO CADASTRO DE CLIENTE:
                    </p>
                    <p className="font-semibold text-[#22301E] mt-0.5 uppercase">
                      {formatPaymentMethodLabel(pm)}
                    </p>
                  </div>
                </div>
              </div>

              {/* AÇÕES: COPIAR, EDITAR, EXCLUIR */}
              <div className="pt-3 border-t border-[#EDF4FA] flex items-center justify-end gap-1.5">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={copyingId === pm.id}
                        onClick={() => handleDuplicate(pm)}
                        className="h-8 px-2.5 rounded-xl border-[#DCE8D6] text-[#2070A0] hover:bg-[#2070A0]/10 text-xs font-semibold flex items-center gap-1.5"
                      >
                        {copyingId === pm.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>COPIAR</span>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent className="text-[11px] font-semibold uppercase bg-[#22301E] text-white">
                      COPIAR FORMA DE PAGAMENTO
                    </TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(pm)}
                        className="h-8 px-2.5 rounded-xl border-[#BFDBF0] text-[#2070A0] hover:bg-[#EDF4FA] text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        <span>EDITAR</span>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent className="text-[11px] font-semibold uppercase bg-[#22301E] text-white">
                      EDITAR FORMA DE PAGAMENTO
                    </TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => confirmDelete(pm)}
                        className="h-8 px-2.5 rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>EXCLUIR</span>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent className="text-[11px] font-semibold uppercase bg-[#22301E] text-white">
                      EXCLUIR FORMA DE PAGAMENTO
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* VISUALIZAÇÃO EM LISTA (TABELA) */
        <div className="bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_4px_16px_rgba(32,112,160,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F0F6FA] border-b border-[#DCE8D6] text-[#2070A0] font-bold text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-3 text-center w-16">ORDEM</th>
                  <th className="py-3 px-4">FORMA DE PAGAMENTO</th>
                  <th className="py-3 px-3 text-center">PARCELAS</th>
                  <th className="py-3 px-4">INTERVALO</th>
                  <th className="py-3 px-4">DETALHES / REGRA</th>
                  <th className="py-3 px-4 text-right">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4FA]">
                {paymentMethods.map((pm, idx) => (
                  <tr
                    key={pm.id}
                    className="hover:bg-[#F8FBFD] transition-colors group text-[#22301E]"
                  >
                    {/* ORDEM */}
                    <td className="py-2.5 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => handleMoveOrder(idx, 'up')}
                                disabled={idx === 0 || reordering}
                                className="p-1 rounded hover:bg-[#EDF4FA] text-[#2070A0] disabled:opacity-20 transition-colors"
                              >
                                <ChevronUp className="h-3.5 w-3.5" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                              SUBIR ORDEM
                            </TooltipContent>
                          </Tooltip>

                          <span className="font-mono font-bold text-[11px] text-[#6E7A68] w-5 text-center">
                            #{idx + 1}
                          </span>

                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => handleMoveOrder(idx, 'down')}
                                disabled={idx === paymentMethods.length - 1 || reordering}
                                className="p-1 rounded hover:bg-[#EDF4FA] text-[#2070A0] disabled:opacity-20 transition-colors"
                              >
                                <ChevronDown className="h-3.5 w-3.5" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                              DESCER ORDEM
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </td>

                    {/* NOME */}
                    <td className="py-2.5 px-4 font-semibold uppercase">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-lg bg-[#EDF4FA] text-[#185B84] flex items-center justify-center shrink-0">
                          <Banknote className="h-4 w-4" />
                        </div>
                        <span className="truncate">{pm.name}</span>
                      </div>
                    </td>

                    {/* PARCELAS */}
                    <td className="py-2.5 px-3 text-center">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#F0F6FA] text-[#2070A0] text-xs font-bold border border-[#2070A0]/20">
                        {String(pm.installments || 1).padStart(2, '0')}X
                      </span>
                    </td>

                    {/* INTERVALO */}
                    <td className="py-2.5 px-4 text-[11px] uppercase text-[#4A5545]">
                      {pm.tipo_intervalo === 'alternado' && pm.intervalos_custom ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#EDF4FA] text-[#185B84] font-semibold">
                          ALT: {pm.intervalos_custom}D
                        </span>
                      ) : formatVencimentoUnicoLabel(pm) ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#EDF4FA] text-[#185B84] font-semibold">
                          VENCE EM {formatVencimentoUnicoLabel(pm)}
                        </span>
                      ) : (
                        <span>A CADA {pm.intervalo_dias || 30} DIAS</span>
                      )}
                    </td>

                    {/* DETALHES / REGRA */}
                    <td className="py-2.5 px-4 text-[11px] uppercase">
                      {pm.permite_dividir ? (
                        <span className="text-[#185B84] font-semibold">
                          DIVISÃO:{' '}
                          {pm.tipo_sinal === 'valor'
                            ? `R$ ${(pm.valor_sinal || 0).toFixed(2)}`
                            : `${pm.valor_sinal || 50}%`}{' '}
                          + RETIRADA
                        </span>
                      ) : parseFormasSelecionadas(pm.formas_selecionadas).length > 0 ? (
                        <span className="text-[#6E7A68]">
                          {parseFormasSelecionadas(pm.formas_selecionadas).join(', ')}
                        </span>
                      ) : (
                        <span className="text-[#6E7A68]">{formatPaymentMethodLabel(pm)}</span>
                      )}
                    </td>

                    {/* AÇÕES */}
                    <td className="py-2.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={copyingId === pm.id}
                                onClick={() => handleDuplicate(pm)}
                                className="h-7 w-7 p-0 rounded-lg text-[#2070A0] hover:bg-[#2070A0]/10"
                              >
                                {copyingId === pm.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                              COPIAR FORMA DE PAGAMENTO
                            </TooltipContent>
                          </Tooltip>

                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => openEditModal(pm)}
                                className="h-7 w-7 p-0 rounded-lg text-[#185B84] hover:bg-[#EDF4FA]"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                              EDITAR FORMA DE PAGAMENTO
                            </TooltipContent>
                          </Tooltip>

                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => confirmDelete(pm)}
                                className="h-7 w-7 p-0 rounded-lg text-[#C76A5A] hover:bg-[#FDF2F0]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                              EXCLUIR FORMA DE PAGAMENTO
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de Formulário (Cadastrar / Editar) — 0.0.756: tela única, obrigatórios no topo,
          avançado recolhível, footer fixo. Validação e handleSubmit inalteradas. */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-3xl gap-0 p-0 overflow-hidden max-h-[92vh]">
          <form
            onSubmit={handleSubmit}
            onKeyDown={(e) => {
              // 0.0.758: neutraliza o submit implícito — Enter em campo de texto/número
              // não submete o formulário (bug do "1" voltando para a 1ª tela)
              if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
                e.preventDefault()
              }
            }}
            className="flex flex-col max-h-[92vh] min-h-0"
          >
            <DialogHeader className="px-5 sm:px-6 pt-5 pb-3 border-b border-[#DCE8D6] shrink-0">
              <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                {editingMethod ? 'Editar Forma de Pagamento' : 'Cadastrar Forma de Pagamento'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                Informe o nome da forma de pagamento e a quantidade de parcelas permitidas.
              </DialogDescription>
            </DialogHeader>

            {/* Área rolável: obrigatórios no topo + opções avançadas recolhidas */}
            <div className="overflow-y-auto min-h-0 px-5 sm:px-6 py-4 space-y-4">
              {/* OBRIGATÓRIOS NO TOPO */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    onChange={(e) => {
                      const prevNum = parseInt(installments, 10) || 1
                      setInstallments(e.target.value)
                      // 0.0.758: fluxo 2→1 parcela — os dias já informados (intervalo)
                      // viram o vencimento único em dias corridos, para salvar sem erro
                      const newNum = parseInt(e.target.value, 10) || 1
                      if (prevNum > 1 && newNum === 1 && !vencimentoDias && !diaFixoMes) {
                        const d = parseInt(intervaloDias, 10)
                        if (!isNaN(d) && d > 0) setVencimentoDias(String(d))
                      }
                    }}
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
              </div>

              {/* 0.0.758: VENCIMENTO ÚNICO + PRESETS (1 parcela) — fora do avançado, é obrigatório */}
              {parseInt(installments, 10) === 1 && (
                <div className="space-y-2.5 p-3.5 rounded-2xl bg-[#F0F6FA] border border-[#DCE8D6]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <Label className="text-xs font-bold text-[#22301E]">
                      Vencimento da Parcela Única *
                    </Label>
                    <div className="flex flex-wrap gap-1.5">
                      {[28, 30, 45, 60, 90].map((d) => (
                        <Button
                          key={d}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setInstallments('1')
                            setVencimentoDias(String(d))
                            setDiaFixoMes('')
                          }}
                          className={`h-7 px-2.5 rounded-lg text-[11px] font-bold border transition-colors ${
                            vencimentoDias === String(d)
                              ? 'bg-[#2070A0] border-[#2070A0] text-white hover:bg-[#185B84]'
                              : 'bg-white border-[#BFDBF0] text-[#2070A0] hover:bg-[#EDF4FA]'
                          }`}
                        >
                          {d === 28 ? 'FATURADO 28 DD' : `${d} DD`}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="vencDias" className="text-[11px] font-medium text-[#556350]">
                        Dias corridos após o faturamento (DD)
                      </Label>
                      <Input
                        id="vencDias"
                        type="number"
                        min="1"
                        max="365"
                        step="1"
                        placeholder="Ex.: 28"
                        value={vencimentoDias}
                        onChange={(e) => {
                          setVencimentoDias(e.target.value)
                          if (e.target.value) setDiaFixoMes('')
                        }}
                        className={`h-10 rounded-xl border-[#DCE8D6] bg-white ${
                          formErrors.vencimento ? 'border-[#C76A5A]' : ''
                        }`}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="diaFixo" className="text-[11px] font-medium text-[#556350]">
                        Dia fixo do mês (alternativa)
                      </Label>
                      <Input
                        id="diaFixo"
                        type="number"
                        min="1"
                        max="31"
                        step="1"
                        placeholder="Ex.: 10"
                        value={diaFixoMes}
                        onChange={(e) => {
                          setDiaFixoMes(e.target.value)
                          if (e.target.value) setVencimentoDias('')
                        }}
                        className={`h-10 rounded-xl border-[#DCE8D6] bg-white ${
                          formErrors.vencimento ? 'border-[#C76A5A]' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {(() => {
                    const singleMethod = {
                      installments: 1,
                      vencimento_dias: parseInt(vencimentoDias, 10) || undefined,
                      dia_fixo_mes: parseInt(diaFixoMes, 10) || undefined,
                    }
                    const label = formatVencimentoUnicoLabel(singleMethod)
                    if (!label) return null
                    const preview = calculateSingleDueDate(singleMethod, `${baseDateStr}T12:00:00`)
                    return (
                      <p className="text-[11px] text-[#185B84] font-semibold uppercase">
                        VENCIMENTO ÚNICO: {label}
                        {preview
                          ? ` — EMITE ${formatDate2Digits(baseDateStr)}, VENCE ${formatDate2Digits(preview)}`
                          : ''}
                      </p>
                    )
                  })()}
                  {formErrors.vencimento && (
                    <p className="text-[11px] text-[#C76A5A] font-medium">
                      {formErrors.vencimento}
                    </p>
                  )}
                </div>
              )}

              {/* 0.0.766: QUITAÇÃO POR PARCELA — formas aceitas por tipo de trecho,
                  no CORPO PRINCIPAL do formulário (uma única tela, fora do avançado) */}
              <div className="space-y-3 p-3.5 rounded-2xl bg-[#F0F6FA] border border-[#DCE8D6]">
                <div>
                  <Label className="text-xs font-bold text-[#22301E] block">
                    Formas de Pagamento Aceitas por Tipo de Parcela
                  </Label>
                  <p className="text-[11px] text-[#6E7A68]">
                    Marque as formas aceitas em cada tipo de trecho da condição (ex.: SINAL aceita
                    Pix/Dinheiro; FATURADO aceita Boleto/Transferência). Pode marcar várias.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
                  {/* Grupo À VISTA (sinal / entrada) */}
                  <div className="space-y-2 p-3 rounded-xl bg-white border border-[#DCE8D6]">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <Label className="text-[11px] font-bold text-[#185B84] uppercase">
                        À VISTA (SINAL / ENTRADA)
                      </Label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setFormasAvista(
                              formasSelecionadas.length > 0 ? [...formasSelecionadas] : [],
                            )
                          }
                          className="text-[10px] font-semibold text-[#2070A0] underline decoration-dotted hover:text-[#185B84]"
                        >
                          copiar das formas à vista
                        </button>
                        {/* 0.0.769: adicionar / editar / excluir formas do grupo */}
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => openFormaGroupDialog('avista', 'add')}
                                className="p-1 rounded-lg border border-[#BFDBF0] text-[#2070A0] hover:bg-[#EDF4FA] transition-colors"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                              ADICIONAR
                            </TooltipContent>
                          </Tooltip>

                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => openFormaGroupDialog('avista', 'edit')}
                                disabled={formasAvista.length === 0}
                                className="p-1 rounded-lg border border-[#BFDBF0] text-[#2070A0] hover:bg-[#EDF4FA] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                              >
                                <Edit2 className="h-3 w-3" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                              EDITAR
                            </TooltipContent>
                          </Tooltip>

                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => openFormaGroupDialog('avista', 'delete')}
                                disabled={formasAvista.length === 0}
                                className="p-1 rounded-lg border border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                              EXCLUIR
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {AVAILABLE_PAYMENT_TYPES.map((type) => {
                        const isSelected = formasAvista.includes(type)
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => toggleFormaAvista(type)}
                            className={`p-2 rounded-xl border text-[11px] font-semibold text-left transition-all flex items-center justify-between ${
                              isSelected
                                ? 'bg-[#E3F0FA] border-[#7FB3D8] text-[#185B84] shadow-xs'
                                : 'bg-white border-[#DCE8D6] text-[#556350] hover:bg-[#F0F6FA]'
                            }`}
                          >
                            <span className="truncate">{type}</span>
                            <span
                              className={`ml-1 h-4 w-4 shrink-0 rounded-full border flex items-center justify-center text-[10px] ${
                                isSelected
                                  ? 'bg-[#2070A0] border-[#2070A0] text-white'
                                  : 'border-[#A8CCE8] bg-white'
                              }`}
                            >
                              {isSelected ? '✓' : ''}
                            </span>
                          </button>
                        )
                      })}
                      {formasAvista
                        .filter((v) => !AVAILABLE_PAYMENT_TYPES.includes(v as never))
                        .map((extra) => {
                          const isSelected = true
                          return (
                            <button
                              key={extra}
                              type="button"
                              onClick={() => toggleFormaAvista(extra)}
                              className={`p-2 rounded-xl border text-[11px] font-semibold text-left transition-all flex items-center justify-between ${
                                isSelected
                                  ? 'bg-[#E3F0FA] border-[#7FB3D8] text-[#185B84] shadow-xs'
                                  : 'bg-white border-[#DCE8D6] text-[#556350] hover:bg-[#F0F6FA]'
                              }`}
                            >
                              <span className="truncate">{extra}</span>
                              <span
                                className={`ml-1 h-4 w-4 shrink-0 rounded-full border flex items-center justify-center text-[10px] ${
                                  isSelected
                                    ? 'bg-[#2070A0] border-[#2070A0] text-white'
                                    : 'border-[#A8CCE8] bg-white'
                                }`}
                              >
                                {isSelected ? '✓' : ''}
                              </span>
                            </button>
                          )
                        })}
                    </div>
                  </div>

                  {/* Grupo FATURADO (boleto / prazo) */}
                  <div className="space-y-2 p-3 rounded-xl bg-white border border-[#DCE8D6]">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <Label className="text-[11px] font-bold text-[#185B84] uppercase">
                        FATURADO (BOLETO / PRAZO)
                      </Label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setFormasFaturado(
                              formasSelecionadas.length > 0 ? [...formasSelecionadas] : [],
                            )
                          }
                          className="text-[10px] font-semibold text-[#2070A0] underline decoration-dotted hover:text-[#185B84]"
                        >
                          copiar das formas aceitas
                        </button>
                        {/* 0.0.769: adicionar / editar / excluir formas do grupo */}
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => openFormaGroupDialog('faturado', 'add')}
                                className="p-1 rounded-lg border border-[#BFDBF0] text-[#2070A0] hover:bg-[#EDF4FA] transition-colors"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                              ADICIONAR
                            </TooltipContent>
                          </Tooltip>

                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => openFormaGroupDialog('faturado', 'edit')}
                                disabled={formasFaturado.length === 0}
                                className="p-1 rounded-lg border border-[#BFDBF0] text-[#2070A0] hover:bg-[#EDF4FA] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                              >
                                <Edit2 className="h-3 w-3" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                              EDITAR
                            </TooltipContent>
                          </Tooltip>

                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => openFormaGroupDialog('faturado', 'delete')}
                                disabled={formasFaturado.length === 0}
                                className="p-1 rounded-lg border border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-semibold uppercase bg-[#22301E] text-white">
                              EXCLUIR
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {AVAILABLE_PAYMENT_TYPES.map((type) => {
                        const isSelected = formasFaturado.includes(type)
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => toggleFormaFaturado(type)}
                            className={`p-2 rounded-xl border text-[11px] font-semibold text-left transition-all flex items-center justify-between ${
                              isSelected
                                ? 'bg-[#E3F0FA] border-[#7FB3D8] text-[#185B84] shadow-xs'
                                : 'bg-white border-[#DCE8D6] text-[#556350] hover:bg-[#F0F6FA]'
                            }`}
                          >
                            <span className="truncate">{type}</span>
                            <span
                              className={`ml-1 h-4 w-4 shrink-0 rounded-full border flex items-center justify-center text-[10px] ${
                                isSelected
                                  ? 'bg-[#2070A0] border-[#2070A0] text-white'
                                  : 'border-[#A8CCE8] bg-white'
                              }`}
                            >
                              {isSelected ? '✓' : ''}
                            </span>
                          </button>
                        )
                      })}
                      {formasFaturado
                        .filter((v) => !AVAILABLE_PAYMENT_TYPES.includes(v as never))
                        .map((extra) => {
                          const isSelected = true
                          return (
                            <button
                              key={extra}
                              type="button"
                              onClick={() => toggleFormaFaturado(extra)}
                              className={`p-2 rounded-xl border text-[11px] font-semibold text-left transition-all flex items-center justify-between ${
                                isSelected
                                  ? 'bg-[#E3F0FA] border-[#7FB3D8] text-[#185B84] shadow-xs'
                                  : 'bg-white border-[#DCE8D6] text-[#556350] hover:bg-[#F0F6FA]'
                              }`}
                            >
                              <span className="truncate">{extra}</span>
                              <span
                                className={`ml-1 h-4 w-4 shrink-0 rounded-full border flex items-center justify-center text-[10px] ${
                                  isSelected
                                    ? 'bg-[#2070A0] border-[#2070A0] text-white'
                                    : 'border-[#A8CCE8] bg-white'
                                }`}
                              >
                                {isSelected ? '✓' : ''}
                              </span>
                            </button>
                          )
                        })}
                    </div>
                  </div>
                </div>
              </div>

              {/* AVANÇADO (recolhível): modo de intervalo, condição à vista, sinal, pré-visualização */}
              <button
                type="button"
                onClick={() => setAdvancedOpen((prev) => !prev)}
                className="w-full flex items-center justify-between gap-2 rounded-2xl border border-[#DCE8D6] bg-[#F0F6FA] px-4 py-3 text-left transition-all hover:bg-[#E8F1F9]"
              >
                <span className="flex items-center gap-2">
                  <Settings2 className="h-4 w-4 text-[#2070A0]" />
                  <span className="text-sm font-semibold text-[#22301E]">Opções avançadas</span>
                  <span className="text-[11px] font-normal text-[#6E7A68]">
                    (intervalos, formas aceitas, sinal e pré-visualização)
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#2070A0] transition-transform duration-200 ${
                    advancedOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {advancedOpen && (
                <div className="space-y-4 animate-fade-in">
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
                              ? 'bg-[#E3F0FA] border-[#7FB3D8] text-[#185B84]'
                              : 'bg-white border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F0F6FA]'
                          }`}
                        >
                          Dias Fixos
                        </button>
                        <button
                          type="button"
                          onClick={() => setTipoIntervalo('alternado')}
                          className={`rounded-xl text-xs font-semibold border transition-all ${
                            tipoIntervalo === 'alternado'
                              ? 'bg-[#E3F0FA] border-[#7FB3D8] text-[#185B84]'
                              : 'bg-white border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F0F6FA]'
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

                  {/* ITEM 2: CONFIGURAÇÃO DE CONDIÇÕES À VISTA (FORMAS E PIX/SINAL DIVIDIDO) */}
                  {(Number(installments) <= 1 || name.toLowerCase().includes('vista')) && (
                    <div className="space-y-3 p-3.5 rounded-2xl bg-[#F0F6FA] border border-[#DCE8D6]">
                      <div>
                        <Label className="text-xs font-bold text-[#22301E] block">
                          Formas de Pagamento Aceitas nesta Condição À Vista
                        </Label>
                        <p className="text-[11px] text-[#6E7A68]">
                          Selecione uma ou mais formas aceitas (Dinheiro, Cartão, Boleto, Link,
                          Transferência, Pix):
                        </p>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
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
                                  ? 'bg-[#E3F0FA] border-[#7FB3D8] text-[#185B84] shadow-xs'
                                  : 'bg-white border-[#DCE8D6] text-[#556350] hover:bg-[#F0F6FA]'
                              }`}
                            >
                              <span>{type}</span>
                              <span
                                className={`h-4 w-4 rounded-full border flex items-center justify-center text-[10px] ${
                                  isSelected
                                    ? 'bg-[#2070A0] border-[#2070A0] text-white'
                                    : 'border-[#A8CCE8] bg-white'
                                }`}
                              >
                                {isSelected ? '✓' : ''}
                              </span>
                            </button>
                          )
                        })}
                      </div>

                      {/* Flag: Permite dividir (sinal + restante na retirada) */}
                      <div className="pt-2 border-t border-[#D8E8F4] space-y-2">
                        <label className="flex items-start gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={permiteDividir}
                            onChange={(e) => setPermiteDividir(e.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded border-[#7FB3D8] text-[#2070A0] focus:ring-[#2070A0] accent-[#2070A0]"
                          />
                          <div>
                            <span className="text-xs font-bold text-[#22301E] block">
                              Permite dividir (sinal + restante na retirada)
                            </span>
                            <span className="text-[11px] text-[#6E7A68] block">
                              Gera exatamente 2 vencimentos: sinal na data da proposta/OS e restante
                              na retirada/entrega.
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
                                      ? 'bg-[#2070A0] text-white'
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
                                      ? 'bg-[#2070A0] text-white'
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
                                <p className="text-[11px] text-[#C76A5A]">
                                  {formErrors.valorSinal}
                                </p>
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
                  {Number(installments) > 1 && tipoIntervalo === 'fixo' && (
                    <div className="space-y-1.5 p-3 rounded-2xl bg-[#F0F6FA] border border-[#DCE8D6]">
                      <Label
                        htmlFor="intervaloDias"
                        className="text-xs font-semibold text-[#22301E]"
                      >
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
                  )}

                  {/* Configuração no Modo ALTERNADO */}
                  {Number(installments) > 1 && tipoIntervalo === 'alternado' && (
                    <div className="space-y-3 p-3.5 rounded-2xl bg-[#F0F6FA] border border-[#DCE8D6]">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="text-xs font-semibold text-[#22301E] block">
                            Intervalos Customizados (Dias entre cada parcela)
                          </Label>
                          <p className="text-[11px] text-[#6E7A68]">
                            Informe a distância de cada parcela ou digite em lista separada por
                            vírgula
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
                            className="h-7 px-2 text-xs text-[#2070A0] hover:bg-[#EDF4FA] rounded-lg flex items-center gap-1"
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
                                onChange={(e) =>
                                  handleUpdateCustomIntervalItem(idx, e.target.value)
                                }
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
                      <div className="pt-2 border-t border-[#D8E8F4] space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#2070A0]" />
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
                            className="h-9 px-3 rounded-xl border-[#BFDBF0] text-[#2070A0] hover:bg-[#EDF4FA] text-xs font-semibold shrink-0"
                          >
                            Calcular & Adicionar
                          </Button>
                        </div>
                        <p className="text-[10px] text-[#6E7A68]">
                          Selecione a data de vencimento desejada e o sistema calcula
                          automaticamente a quantidade de dias até ela.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* CARD DE PRÉ-VISUALIZAÇÃO DAS DATAS DE VENCIMENTO RESULTANTES */}
                  <div className="p-3.5 rounded-2xl bg-[#FCFDFC] border border-[#7FB3D8]/60 space-y-2">
                    <div className="flex items-center justify-between pb-1.5 border-b border-[#EDF4FA]">
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-[#2070A0]" />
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
                              <span className="font-bold text-[#185B84] block">
                                {formatDate2Digits(baseDateStr)}
                              </span>
                              <span className="text-[10px] text-[#6E7A68] font-normal block">
                                No ato / emissão (+0d)
                              </span>
                            </div>
                          </div>
                          <div className="p-2 rounded-xl bg-white border border-[#DCE8D6] flex items-center justify-between text-xs font-mono">
                            <span className="font-bold text-[#22301E]">Restante:</span>
                            <div className="text-right">
                              <span className="font-bold text-[#185B84] block">
                                {formatDate2Digits(previewRestanteDate)}
                              </span>
                              <span className="text-[10px] text-[#6E7A68] font-normal block">
                                Na retirada (+{previewStepDays}d)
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
                                <span className="font-bold text-[#185B84] block">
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
              )}
            </div>

            {/* FOOTER FIXO com SALVAR */}
            <DialogFooter className="shrink-0 border-t border-[#DCE8D6] px-5 sm:px-6 py-3.5 bg-white gap-2 sm:gap-0">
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
                className="rounded-xl bg-[#2070A0] hover:bg-[#185B84] text-white"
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

      {/* 0.0.769: Diálogo ADICIONAR / EDITAR / EXCLUIR forma em um grupo
          de "Formas de Pagamento Aceitas por Tipo de Parcela" */}
      <Dialog
        open={formaGroupDialog !== null}
        onOpenChange={(open) => {
          if (!open) setFormaGroupDialog(null)
        }}
      >
        <DialogContent className="rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              {formaGroupDialog?.mode === 'add' && 'Adicionar Forma ao Grupo'}
              {formaGroupDialog?.mode === 'edit' && 'Editar Forma do Grupo'}
              {formaGroupDialog?.mode === 'delete' && 'Excluir Forma do Grupo'}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2">
              {formaGroupDialog && FORMA_GROUP_LABEL[formaGroupDialog.group]}
              {formaGroupDialog?.mode !== 'delete' &&
                ' — o valor pode ser um dos tipos canônicos ou um nome livre.'}
              {formaGroupDialog?.mode === 'delete' &&
                ' — a forma sai da lista deste grupo (nada é apagado globalmente).'}
            </DialogDescription>
          </DialogHeader>

          {formaGroupDialog?.mode === 'delete' ? (
            <div className="space-y-2 pt-1">
              <Label className="text-xs font-semibold text-[#22301E]">Forma a excluir *</Label>
              <Select value={formaGroupSelected} onValueChange={handleFormaGroupSelectedChange}>
                <SelectTrigger className="h-11 rounded-xl border-[#DCE8D6] w-full">
                  <SelectValue placeholder="Selecione a forma..." />
                </SelectTrigger>
                <SelectContent>
                  {getFormasGrupo(formaGroupDialog.group).map((v) => (
                    <SelectItem key={v} value={v}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-[#6E7A68]">
                A forma deixa de aparecer marcada neste grupo. Salve o cadastro para gravar a
                alteração.
              </p>
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              {formaGroupDialog?.mode === 'edit' && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#22301E]">Forma existente *</Label>
                  <Select value={formaGroupSelected} onValueChange={handleFormaGroupSelectedChange}>
                    <SelectTrigger className="h-11 rounded-xl border-[#DCE8D6] w-full">
                      <SelectValue placeholder="Selecione a forma..." />
                    </SelectTrigger>
                    <SelectContent>
                      {getFormasGrupo(formaGroupDialog.group).map((v) => (
                        <SelectItem key={v} value={v}>
                          {v}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="formaGroupValue" className="text-xs font-semibold text-[#22301E]">
                  {formaGroupDialog?.mode === 'edit' ? 'Novo nome *' : 'Nome da forma *'}
                </Label>
                <Input
                  id="formaGroupValue"
                  type="text"
                  placeholder="Ex.: Cartão de Crédito, Cheque, Boleto 30/60..."
                  value={formaGroupValue}
                  onChange={(e) => {
                    setFormaGroupValue(e.target.value)
                    setFormaGroupError('')
                  }}
                  className={`h-11 rounded-xl border-[#DCE8D6] ${
                    formaGroupError ? 'border-[#C76A5A]' : ''
                  }`}
                  autoFocus
                />
                <p className="text-[11px] text-[#6E7A68]">
                  Pode ser um dos 7 tipos do sistema ou um valor livre (ex.: "Cheque", "Débito
                  Automático").
                </p>
                {formaGroupError && (
                  <p className="text-[11px] text-[#C76A5A] font-medium">{formaGroupError}</p>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              onClick={() => setFormaGroupDialog(null)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleSaveFormaGroupDialog}
              className={
                formaGroupDialog?.mode === 'delete'
                  ? 'rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white'
                  : 'rounded-xl bg-[#2070A0] hover:bg-[#185B84] text-white'
              }
            >
              {formaGroupDialog?.mode === 'add' && 'Adicionar'}
              {formaGroupDialog?.mode === 'edit' && 'Salvar'}
              {formaGroupDialog?.mode === 'delete' && 'Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
