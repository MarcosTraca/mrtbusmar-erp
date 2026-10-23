import React, { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useParams, Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  Save,
  Printer,
  Trash2,
  Plus,
  X,
  FileText,
  UserPlus,
  Loader2,
  Building,
  ExternalLink,
  MessageCircle,
  Mail,
  Tag,
  Check,
  AlertTriangle,
  Download,
  Send,
  Eye,
  EyeOff,
  Copy,
  Search,
} from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import {
  getServiceOrderById,
  createServiceOrder,
  updateServiceOrder,
  deleteServiceOrder,
  cancelServiceOrder,
  getNextServiceOrderNumber,
  formatOrderOfficialNumber,
  buildOrderFinishedWhatsAppUrl,
  buildOrderFinishedMailtoUrl,
  type ServiceOrderModel,
  type ServiceOrderStatus,
  downloadOrderAttachment,
} from '@/services/serviceOrders'
import { getDocumentTextByKey } from '@/services/documentTexts'
import { getClients, type ClientModel } from '@/services/clients'
import { QuickClientModal } from '@/components/QuickClientModal'
import { NewClientChoiceDialog } from '@/components/NewClientChoiceDialog'
import { getItems, type ItemModel } from '@/services/items'
import {
  formatCurrencyBRL,
  formatDate2Digits,
  formatDateTime2Digits,
  formatZeroPad,
  formatInstallmentLabel,
  parseCurrencyInput,
  formatCurrencyValue,
} from '@/lib/formatters'
import {
  getPaymentMethods,
  type PaymentMethodModel,
  calculateInstallmentDayOffsets,
} from '@/services/paymentMethods'
import { getProductionTypes, type ProductionTypeModel } from '@/services/productionTypes'
import { getTransportadoras, type TransportadoraModel } from '@/services/transportadoras'
import { QuickTransportadoraModal, formatLicensePlate } from '@/components/QuickTransportadoraModal'
import {
  TransporteVolumeSection,
  type VolumeItemRow,
  parseVolumeItemsList,
} from '@/components/TransporteVolumeSection'
import { formatCpf, formatPhone } from '@/services/externalLookup'
import {
  getCommercialStatuses,
  type CommercialStatusModel,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getServiceProposals,
  type ServiceProposalModel,
  INVOICE_TYPES,
  formatProposalOfficialNumber,
  type ProposalItem,
  type ProposalInstallment,
  type ProposalAttachmentItem,
  syncOrderToLinkedProposal,
} from '@/services/serviceProposals'
import { OrderPrintView } from '@/components/OrderPrintView'
import { QuickLabelPrintModal } from '@/components/QuickLabelPrintModal'
import { useModulePermission } from '@/hooks/use-module-permission'
import { generateReceivablesFromServiceOrder } from '@/services/finance'
import { createNotification } from '@/services/notifications'
import {
  getManagersAndAdminsList,
  verifyManagerOrAdminPassword,
  type ManagerOrAdminOption,
} from '@/services/proposalCancellation'
import { Ban, History as HistoryIcon, Layers, ArrowRightLeft } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  getOrderHistory,
  recordOrderHistory,
  type OrderHistoryModel,
} from '@/services/orderHistory'

export function OrdemServicoForm() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const isReadOnly = searchParams.get('view') === '1' || searchParams.get('readonly') === '1'
  const navigate = useNavigate()
  const { toast } = useToast()
  const { user } = useAuth()
  const {
    canAdd,
    canUpdate: rawCanUpdate,
    canDelete: rawCanDelete,
    canCancel,
    canViewValues,
    canPrintWithValue,
    canPrintWithoutValue,
    canViewPaymentTerms,
    canViewFiles,
    canDeleteFiles,
  } = useModulePermission('ordens_servico')

  const isEditing = Boolean(id && id !== 'novo')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [labelModalOpen, setLabelModalOpen] = useState(false)
  const [postPrintDialogOpen, setPostPrintDialogOpen] = useState(false)
  const [postSaveSendModalOpen, setPostSaveSendModalOpen] = useState(false)

  // Modal Cancelamento da OS (motivo obrigatório e senha gerente/admin)
  const [cancelModalOpen, setCancelModalOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [managersAndAdminsList, setManagersAndAdminsList] = useState<ManagerOrAdminOption[]>([])
  const [selectedManagerOrAdminEmail, setSelectedManagerOrAdminEmail] = useState('')
  const [managerPassword, setManagerPassword] = useState('')
  const [cancelling, setCancelling] = useState(false)

  // Modal de Notificação ao Finalizar OS
  const [finishNotificationModalOpen, setFinishNotificationModalOpen] = useState(false)
  const [notificationOrderRecord, setNotificationOrderRecord] = useState<ServiceOrderModel | null>(
    null,
  )
  const [customNotificationTemplate, setCustomNotificationTemplate] = useState<string>('')

  // Registro original
  const [orderRecord, setOrderRecord] = useState<ServiceOrderModel | null>(null)

  // Coleções de apoio
  const [clients, setClients] = useState<ClientModel[]>([])
  const [catalogItems, setCatalogItems] = useState<ItemModel[]>([])
  const [paymentMethodsList, setPaymentMethodsList] = useState<PaymentMethodModel[]>([])
  const [productionTypesList, setProductionTypesList] = useState<ProductionTypeModel[]>([])
  const [commercialStatusesList, setCommercialStatusesList] = useState<CommercialStatusModel[]>([])
  const [proposalsList, setProposalsList] = useState<ServiceProposalModel[]>([])

  // Modal de Escolha de Cadastro (Rápido ou Completo) e Modal Rápido
  const [clientChoiceDialogOpen, setClientChoiceDialogOpen] = useState(false)
  const [quickClientModalOpen, setQuickClientModalOpen] = useState(false)
  const [quickTransportadoraModalOpen, setQuickTransportadoraModalOpen] = useState(false)
  const [transportadorasList, setTransportadorasList] = useState<TransportadoraModel[]>([])

  // Campos do formulário
  const [orderSeq, setOrderSeq] = useState<number>(1)
  const [orderYear, setOrderYear] = useState<number>(new Date().getFullYear())
  const [officialNumber, setOfficialNumber] = useState<string>('OS nº 1/26')
  const [clientId, setClientId] = useState<string>('')
  const [status, setStatus] = useState<ServiceOrderStatus>('aberta')
  const [commercialStatus, setCommercialStatus] = useState<string>('Em Produção')

  // Se a OS estiver cancelada ou em modo visualização (isReadOnly), fica em modo somente-leitura (sem salvar nem excluir)
  const isCancelled = status === 'cancelada' || orderRecord?.status === 'cancelada'
  const effectiveReadOnly = isReadOnly || isCancelled
  const canUpdate = effectiveReadOnly ? false : rawCanUpdate
  const canDelete = effectiveReadOnly ? false : rawCanDelete
  const [serviceType, setServiceType] = useState<string>('Corte e Dobra')
  const [refProposalNumber, setRefProposalNumber] = useState<string>('')
  const [issueDate, setIssueDate] = useState<string>(new Date().toISOString().slice(0, 10))
  const [executionDeadline, setExecutionDeadline] = useState<string>('5 dias úteis')
  const [paymentTerm, setPaymentTerm] = useState<string>('')
  const [authorizationStatus, setAuthorizationStatus] = useState<string>('Liberado')
  const [orderResponsible, setOrderResponsible] = useState<string>('')
  const [purchaseOrderNumber, setPurchaseOrderNumber] = useState<string>('')
  const [invoiceNumber, setInvoiceNumber] = useState<string>('')
  const [invoiceType, setInvoiceType] = useState<string>('Beneficiamento de Material')
  const [frete, setFrete] = useState<'FOB' | 'CIF' | 'TERCEIRIZADO' | string>('FOB')
  const [freteTipoTerceirizado, setFreteTipoTerceirizado] = useState<string>('Lalamove')
  const [freteTerceirizadoNome, setFreteTerceirizadoNome] = useState<string>('')
  const [freteTerceirizadoPlaca, setFreteTerceirizadoPlaca] = useState<string>('')
  const [freteTerceirizadoCpf, setFreteTerceirizadoCpf] = useState<string>('')
  const [freteTerceirizadoTelefone, setFreteTerceirizadoTelefone] = useState<string>('')

  // Campos de Transporte / Coleta / Volumes
  const [transporteId, setTransporteId] = useState<string>('')
  const [transporteNome, setTransporteNome] = useState<string>('')
  const [numeroColeta, setNumeroColeta] = useState<string>('')
  const [dataPedidoColeta, setDataPedidoColeta] = useState<string>('')
  const [nomeAtendente, setNomeAtendente] = useState<string>('')
  const [valorTransporte, setValorTransporte] = useState<number>(0)
  const [volumeItems, setVolumeItems] = useState<VolumeItemRow[]>([
    {
      id: `vol-${Date.now()}-1`,
      quantidade: 1,
      peso: 0,
      tipo: 'VOLUME',
      dimensao: '',
    },
  ])
  const [notes, setNotes] = useState<string>('')

  // Abas do formulário da OS: 'dados' (padrão) e 'historico'
  const [activeFormTab, setActiveFormTab] = useState<'dados' | 'historico'>('dados')
  const [orderHistoryList, setOrderHistoryList] = useState<OrderHistoryModel[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Função para carregar histórico da OS
  const loadHistory = async (targetId?: string) => {
    const currentId = targetId || id
    if (!currentId || currentId === 'nova' || currentId === 'novo') {
      setOrderHistoryList([])
      return
    }
    setLoadingHistory(true)
    try {
      const records = await getOrderHistory(currentId)
      setOrderHistoryList(records)
    } catch (err) {
      console.warn('Erro ao carregar histórico da OS:', err)
      setOrderHistoryList([])
    } finally {
      setLoadingHistory(false)
    }
  }

  // Carrega histórico quando mudar para a aba 'historico'
  useEffect(() => {
    if (activeFormTab === 'historico' && id && id !== 'nova' && id !== 'novo') {
      loadHistory(id)
    }
  }, [activeFormTab, id])

  // Controle de visibilidade de valores na tabela de itens da OS (em tela - afeta apenas colunas Valor Unitário e Subtotal)
  const [showItemValues, setShowItemValues] = useState<boolean>(true)

  // Tipos de serviço disponíveis consolidados (padrões + cadastrados em TiposProducao)
  const availableServiceTypeNames = useMemo(() => {
    const defaults = [
      'Calandragem',
      'Chanfro',
      'Corte a Laser',
      'Corte e Dobra',
      'Dobra CNC',
      'Furação',
      'Gravação Laser',
      'Montagem',
      'Oxicorte',
      'Pintura Eletrostática',
      'Plasma',
      'Solda Laser',
      'Solda MAG',
      'Solda TIG',
    ]
    const custom = productionTypesList.map((pt) => pt.name).filter(Boolean)
    const combined = Array.from(new Set([...defaults, ...custom]))
    return combined.sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }))
  }, [productionTypesList])

  // Estado da busca dentro do popover de Tipos de Serviço por índice do item
  const [serviceTypeSearchTerms, setServiceTypeSearchTerms] = useState<Record<number, string>>({})

  // Estado de foco/digitação nos inputs de Valor Unitário
  const [focusedUnitPriceIndex, setFocusedUnitPriceIndex] = useState<number | null>(null)
  const [rawUnitPriceInputs, setRawUnitPriceInputs] = useState<Record<number, string>>({})

  // Composição de Valores por item: { materialValue?: number, serviceValues?: Record<string, number>, serviceQuantities?: Record<string, number> }
  const [itemsCostComposition, setItemsCostComposition] = useState<
    Array<{
      materialValue?: number
      serviceValues?: { [serviceName: string]: number }
      serviceQuantities?: { [serviceName: string]: number }
    }>
  >([])

  // Controle de expansão do bloco de composição de valores por item
  const [expandedItems, setExpandedItems] = useState<Record<number, boolean>>({})

  const toggleItemExpansion = (idx: number) => {
    setExpandedItems((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }))
  }

  // Itens da OS
  const [items, setItems] = useState<ProposalItem[]>([
    {
      name: 'Corte a Laser Chapa de Aço Carbono 1/8"',
      quantity: 1,
      unitPrice: 0,
      subtotal: 0,
    },
  ])

  // Parcelas desmembradas
  const [installments, setInstallments] = useState<ProposalInstallment[]>([])

  // Três grupos de anexos
  const [drawingsAttachments, setDrawingsAttachments] = useState<ProposalAttachmentItem[]>([])
  const [fiscalAttachments, setFiscalAttachments] = useState<ProposalAttachmentItem[]>([])
  const [otherAttachments, setOtherAttachments] = useState<ProposalAttachmentItem[]>([])

  const drawingsInputRef = useRef<HTMLInputElement>(null)
  const fiscalInputRef = useRef<HTMLInputElement>(null)
  const othersInputRef = useRef<HTMLInputElement>(null)

  // Controle de impressão
  const [printHidePrices, setPrintHidePrices] = useState<boolean>(false)
  const printAreaRef = useRef<HTMLDivElement>(null)

  // Cliente selecionado
  const selectedClient = useMemo(() => clients.find((c) => c.id === clientId), [clients, clientId])

  // Carregar dados de apoio e ordem existente
  useEffect(() => {
    let mounted = true

    async function loadData() {
      try {
        setLoading(true)
        const [cList, itList, pmList, ptList, csList, prList, trList] = await Promise.all([
          getClients(),
          getItems(),
          getPaymentMethods(),
          getProductionTypes(),
          getCommercialStatuses(),
          getServiceProposals(),
          getTransportadoras('', false).catch(() => []),
        ])

        if (!mounted) return
        setClients(cList)
        setCatalogItems(itList)
        setPaymentMethodsList(pmList)
        setProductionTypesList(ptList)
        setCommercialStatusesList(csList)
        setProposalsList(prList)
        setTransportadorasList(trList || [])

        getManagersAndAdminsList().then((mgrs) => {
          if (!mounted) return
          setManagersAndAdminsList(mgrs)
          if (mgrs.length > 0 && !selectedManagerOrAdminEmail) {
            setSelectedManagerOrAdminEmail(mgrs[0].email)
          }
        })

        // Carrega template customizado de OS Finalizada se configurado nos Dizeres
        try {
          const docText = await getDocumentTextByKey('os_finalizada_notificacao')
          if (docText?.content) {
            setCustomNotificationTemplate(docText.content)
          }
        } catch {
          /* intentionally ignored */
        }

        if (isEditing && id) {
          const rec = await getServiceOrderById(id)
          if (!mounted) return
          setOrderRecord(rec)

          const formatted = formatOrderOfficialNumber(rec.number, rec.order_seq, rec.order_year)
          setOfficialNumber(formatted)
          setOrderSeq(rec.order_seq || 1)
          setOrderYear(rec.order_year || new Date().getFullYear())
          setClientId(rec.client || '')
          setStatus(rec.status || 'aberta')
          setCommercialStatus(rec.commercial_status || 'Em Produção')
          setServiceType(rec.service_type || 'Corte e Dobra')
          setRefProposalNumber(rec.ref_proposal_number || '')
          setIssueDate(
            rec.issue_date
              ? new Date(rec.issue_date).toISOString().slice(0, 10)
              : new Date(rec.created).toISOString().slice(0, 10),
          )
          setExecutionDeadline(rec.execution_deadline || rec.due_date || '5 dias úteis')
          setPaymentTerm(rec.payment_term || '')
          setAuthorizationStatus(rec.authorization_status || 'Liberado')
          setOrderResponsible(rec.order_responsible || rec.responsible || user?.name || '')
          setPurchaseOrderNumber(rec.purchase_order_number || '')
          setInvoiceNumber(rec.invoice_number || '')
          setInvoiceType(rec.invoice_type || 'Beneficiamento de Material')
          setFrete(rec.frete || 'FOB')
          setFreteTipoTerceirizado(rec.frete_tipo_terceirizado || 'Lalamove')
          setFreteTerceirizadoNome(rec.frete_terceirizado_nome || '')
          setFreteTerceirizadoPlaca(rec.frete_terceirizado_placa || '')
          setFreteTerceirizadoCpf(rec.frete_terceirizado_cpf || '')
          setFreteTerceirizadoTelefone(rec.frete_terceirizado_telefone || '')
          setTransporteId((rec as any).transporte_id || '')
          setTransporteNome((rec as any).transporte_nome || '')
          setNumeroColeta((rec as any).numero_coleta || '')
          setDataPedidoColeta(
            (rec as any).data_pedido_coleta ? (rec as any).data_pedido_coleta.slice(0, 10) : '',
          )
          setNomeAtendente((rec as any).nome_atendente || '')
          setValorTransporte(Number((rec as any).valor_transporte) || 0)
          setVolumeItems(parseVolumeItemsList((rec as any).volume_items))
          setNotes(rec.notes || rec.description || '')

          if (rec.items && Array.isArray(rec.items) && rec.items.length > 0) {
            setItems(rec.items as ProposalItem[])
          }

          // Carrega Composição de Valores salva na OS (se houver)
          try {
            let compData: any = (rec as any).value_composition
            if (typeof compData === 'string') compData = JSON.parse(compData)
            if (compData && typeof compData === 'object') {
              if (
                Array.isArray(compData.itemsComposition) &&
                compData.itemsComposition.length > 0
              ) {
                setItemsCostComposition(
                  compData.itemsComposition.map((ic: any) => ({
                    materialValue: Number(ic.materialValue) || 0,
                    serviceValues:
                      ic.serviceValues && typeof ic.serviceValues === 'object'
                        ? ic.serviceValues
                        : {},
                    serviceQuantities:
                      ic.serviceQuantities && typeof ic.serviceQuantities === 'object'
                        ? ic.serviceQuantities
                        : {},
                  })),
                )
              } else if (compData.serviceValues || compData.materialValue) {
                setItemsCostComposition([
                  {
                    materialValue: Number(compData.materialValue) || 0,
                    serviceValues:
                      compData.serviceValues && typeof compData.serviceValues === 'object'
                        ? compData.serviceValues
                        : {},
                    serviceQuantities:
                      compData.serviceQuantities && typeof compData.serviceQuantities === 'object'
                        ? compData.serviceQuantities
                        : {},
                  },
                ])
              }
            }
          } catch {
            /* intentionally ignored */
          }

          if (
            rec.installments_data &&
            Array.isArray(rec.installments_data) &&
            rec.installments_data.length > 0
          ) {
            setInstallments(rec.installments_data as ProposalInstallment[])
          }

          if (rec.attachments_data && Array.isArray(rec.attachments_data)) {
            const allAtt = rec.attachments_data as ProposalAttachmentItem[]
            setDrawingsAttachments(allAtt.filter((a) => a.category === 'drawings'))
            setFiscalAttachments(allAtt.filter((a) => a.category === 'fiscal_orders'))
            setOtherAttachments(allAtt.filter((a) => a.category === 'others'))
          }
        } else {
          // Nova OS: gera numeração sequencial do ano
          const nextInfo = await getNextServiceOrderNumber()
          if (!mounted) return
          setOfficialNumber(nextInfo.number)
          setOrderSeq(nextInfo.seq)
          setOrderYear(nextInfo.year)
          setFrete('FOB')
          setFreteTipoTerceirizado('Lalamove')
          setFreteTerceirizadoNome('')
          setFreteTerceirizadoPlaca('')
          setFreteTerceirizadoCpf('')
          setFreteTerceirizadoTelefone('')
          setTransporteId('')
          setTransporteNome('')
          setNumeroColeta('')
          setDataPedidoColeta('')
          setNomeAtendente('')
          setValorTransporte(0)
          setVolumeItems([
            {
              id: `vol-${Date.now()}-1`,
              quantidade: 1,
              peso: 0,
              tipo: 'VOLUME',
              dimensao: '',
            },
          ])
          setOrderResponsible(user?.name || user?.email || 'MRT Busmar')
        }
      } catch (err: any) {
        console.error('Erro ao carregar dados da OS:', err)
        toast({
          title: 'Erro ao carregar OS',
          description: err?.message || 'Falha ao buscar os dados da ordem de serviço.',
          variant: 'destructive',
        })
      } finally {
        if (mounted) setLoading(false)
      }
    }

    loadData()
    return () => {
      mounted = false
    }
  }, [id, isEditing, user])

  // Ajuste do número ao alterar a data de emissão
  const handleIssueDateChange = async (newDateStr: string) => {
    setIssueDate(newDateStr)
    if (!isEditing && newDateStr) {
      const yearFromDate = new Date(newDateStr).getFullYear()
      if (!isNaN(yearFromDate) && yearFromDate !== orderYear) {
        try {
          const nextInfo = await getNextServiceOrderNumber(yearFromDate)
          setOfficialNumber(nextInfo.number)
          setOrderSeq(nextInfo.seq)
          setOrderYear(nextInfo.year)
        } catch (e) {
          console.error(e)
        }
      }
    }
  }

  // Preenche dados a partir de uma proposta de serviço vinculada
  const handleSelectProposal = (propNumber: string) => {
    setRefProposalNumber(propNumber)
    const found = proposalsList.find((p) => p.number === propNumber)
    if (found) {
      if (found.client && !clientId) {
        setClientId(found.client)
      }
      if (found.service_type) setServiceType(found.service_type)
      if (found.execution_deadline) setExecutionDeadline(found.execution_deadline)
      if (found.payment_term) setPaymentTerm(found.payment_term)
      if (found.order_responsible) setOrderResponsible(found.order_responsible)
      if (found.purchase_order_number) setPurchaseOrderNumber(found.purchase_order_number)
      if (found.invoice_number) setInvoiceNumber(found.invoice_number)
      if (found.invoice_type) setInvoiceType(found.invoice_type)
      if (found.frete) setFrete(found.frete)
      if (found.frete_tipo_terceirizado) setFreteTipoTerceirizado(found.frete_tipo_terceirizado)
      if (found.frete_terceirizado_nome) setFreteTerceirizadoNome(found.frete_terceirizado_nome)
      if (found.frete_terceirizado_placa) setFreteTerceirizadoPlaca(found.frete_terceirizado_placa)
      if (found.frete_terceirizado_cpf) setFreteTerceirizadoCpf(found.frete_terceirizado_cpf)
      if (found.frete_terceirizado_telefone)
        setFreteTerceirizadoTelefone(found.frete_terceirizado_telefone)
      if (found.notes) setNotes(found.notes)
      if (Array.isArray(found.items) && found.items.length > 0) {
        setItems(found.items as ProposalItem[])
      }

      // Sincroniza composição de valores da proposta vinculada (se houver)
      if (found.value_composition) {
        try {
          let compData: any = found.value_composition
          if (typeof compData === 'string') compData = JSON.parse(compData)
          if (compData && typeof compData === 'object') {
            if (Array.isArray(compData.itemsComposition) && compData.itemsComposition.length > 0) {
              setItemsCostComposition(
                compData.itemsComposition.map((ic: any) => ({
                  materialValue: Number(ic.materialValue) || 0,
                  serviceValues:
                    ic.serviceValues && typeof ic.serviceValues === 'object'
                      ? ic.serviceValues
                      : {},
                  serviceQuantities:
                    ic.serviceQuantities && typeof ic.serviceQuantities === 'object'
                      ? ic.serviceQuantities
                      : {},
                })),
              )
            } else if (compData.serviceValues || compData.materialValue) {
              setItemsCostComposition([
                {
                  materialValue: Number(compData.materialValue) || 0,
                  serviceValues:
                    compData.serviceValues && typeof compData.serviceValues === 'object'
                      ? compData.serviceValues
                      : {},
                  serviceQuantities:
                    compData.serviceQuantities && typeof compData.serviceQuantities === 'object'
                      ? compData.serviceQuantities
                      : {},
                },
              ])
            }
          }
        } catch {
          /* intentionally ignored */
        }
      }

      toast({
        title: 'Proposta vinculada',
        description: `Dados importados da proposta ${found.number}.`,
      })
    }
  }

  // Cálculo do total
  const totalAmount = useMemo(() => {
    return items.reduce((acc, it) => acc + (it.subtotal || 0), 0)
  }, [items])

  // Lógica de cálculo de parcelas baseada na Forma de Pagamento (suporta fixo e alternado)
  const paymentDaysInfo = useMemo(() => {
    if (!paymentTerm) return { isCash: true, days: [0], text: 'À Vista', count: 1 }

    const pm = paymentMethodsList.find(
      (m) =>
        m.name.trim().toLowerCase() === paymentTerm.trim().toLowerCase() ||
        m.id === paymentTerm.trim(),
    )
    if (pm && pm.installments && pm.installments > 1) {
      const instCount = pm.installments
      const days = calculateInstallmentDayOffsets(pm)
      return {
        isCash: false,
        days,
        text: `${instCount}x`,
        count: instCount,
        interval: pm.intervalo_dias || 30,
      }
    }

    const matchX = paymentTerm.match(/(\d+)x/i)
    if (matchX && matchX[1]) {
      const count = parseInt(matchX[1], 10)
      if (count > 1) {
        const days = Array.from({ length: count }, (_, i) => (i + 1) * 30)
        return { isCash: false, days, text: `${count}x`, count, interval: 30 }
      }
    }

    return { isCash: true, days: [0], text: 'À Vista', count: 1 }
  }, [paymentTerm, paymentMethodsList])

  // Desmembramento de parcelas: só ocorre após ser preenchida a condição de pagamento
  useEffect(() => {
    if (!paymentTerm || !paymentTerm.trim()) {
      setInstallments([])
      return
    }

    const baseDate = issueDate ? new Date(issueDate) : new Date()
    const { isCash, days, count } = paymentDaysInfo

    if (isCash || count <= 1) {
      const d = new Date(baseDate)
      const dayOffset = days[0] || 0
      d.setDate(d.getDate() + dayOffset)
      setInstallments([
        {
          number: 1,
          label: 'Parcela única',
          discount: 0,
          amount: totalAmount,
          dueDate: d.toISOString().slice(0, 10),
          status: 'Pendente',
          receipt_type: 'total',
          receipt_amount: totalAmount,
        },
      ])
      return
    }

    const partAmount = Math.round((totalAmount / count) * 100) / 100
    const newInstallments: ProposalInstallment[] = days.map((dayNum, idx) => {
      const d = new Date(baseDate)
      d.setDate(d.getDate() + dayNum)
      const currentAmount =
        idx === days.length - 1
          ? Math.max(0, Math.round((totalAmount - partAmount * (count - 1)) * 100) / 100)
          : partAmount

      return {
        number: idx + 1,
        label: formatInstallmentLabel(idx, count),
        discount: 0,
        amount: currentAmount,
        dueDate: d.toISOString().slice(0, 10),
        status: 'Pendente',
        receipt_type: 'parcelado',
        receipt_amount: currentAmount,
      }
    })

    setInstallments(newInstallments)
  }, [issueDate, totalAmount, paymentDaysInfo, paymentTerm])

  // Manipuladores de itens
  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        name: '',
        description: '',
        quantity: 1,
        unitPrice: 0,
        subtotal: 0,
      },
    ])
    setItemsCostComposition((prev) => [
      ...prev,
      { materialValue: 0, serviceValues: {}, serviceQuantities: {} },
    ])
  }

  const handleUpdateItem = (index: number, field: keyof ProposalItem, value: string | number) => {
    setItems((prev) => {
      const copy = [...prev]
      const cur = { ...copy[index] }

      if (field === 'name') {
        cur.name = String(value)
      } else if (field === 'description') {
        cur.description = String(value)
      } else if (field === 'code') {
        cur.code = String(value)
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

  const handleDuplicateItem = (index: number) => {
    const itemToDup = items[index]
    if (!itemToDup) return
    const duplicated: ProposalItem = {
      ...itemToDup,
      name: itemToDup.name ? `${itemToDup.name} (Cópia)` : '',
    }
    const dupComp = itemsCostComposition[index]
      ? {
          materialValue: itemsCostComposition[index].materialValue || 0,
          serviceValues: { ...(itemsCostComposition[index].serviceValues || {}) },
          serviceQuantities: { ...(itemsCostComposition[index].serviceQuantities || {}) },
        }
      : { materialValue: 0, serviceValues: {}, serviceQuantities: {} }

    setItems((prev) => {
      const copy = [...prev]
      copy.splice(index + 1, 0, duplicated)
      return copy
    })
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      copy.splice(index + 1, 0, dupComp)
      return copy
    })
    setExpandedItems((prev) => ({ ...prev, [index + 1]: true }))
  }

  const handleToggleItemServiceType = (itemIndex: number, serviceName: string) => {
    setItems((prev) => {
      const copy = [...prev]
      const cur = { ...copy[itemIndex] }
      const currentDesc = cur.description || ''
      const currentTypes = currentDesc
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
      const exists = currentTypes.some((t) => t.toLowerCase() === serviceName.trim().toLowerCase())
      let updatedTypes: string[]
      if (exists) {
        updatedTypes = currentTypes.filter(
          (t) => t.toLowerCase() !== serviceName.trim().toLowerCase(),
        )
      } else {
        updatedTypes = [...currentTypes, serviceName.trim()]
      }
      cur.description = updatedTypes.join('; ')
      copy[itemIndex] = cur
      return copy
    })
  }

  const handleUpdateItemService = (itemIdx: number, serviceName: string, val: number) => {
    if (val > 0) {
      setExpandedItems((prev) => ({ ...prev, [itemIdx]: true }))
    }
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      while (copy.length <= itemIdx) {
        copy.push({ materialValue: 0, serviceValues: {}, serviceQuantities: {} })
      }
      const curItem = copy[itemIdx] || {
        materialValue: 0,
        serviceValues: {},
        serviceQuantities: {},
      }
      copy[itemIdx] = {
        ...curItem,
        serviceValues: {
          ...(curItem.serviceValues || {}),
          [serviceName]: val,
        },
      }
      return copy
    })
  }

  const handleUpdateItemServiceQuantity = (itemIdx: number, serviceName: string, qty: number) => {
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      while (copy.length <= itemIdx) {
        copy.push({ materialValue: 0, serviceValues: {}, serviceQuantities: {} })
      }
      const curItem = copy[itemIdx] || {
        materialValue: 0,
        serviceValues: {},
        serviceQuantities: {},
      }
      copy[itemIdx] = {
        ...curItem,
        serviceQuantities: {
          ...(curItem.serviceQuantities || {}),
          [serviceName]: Math.max(1, qty || 1),
        },
      }
      return copy
    })
  }

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index))
    setItemsCostComposition((prev) => prev.filter((_, i) => i !== index))
  }

  const handleToggleInstallmentStatus = (index: number) => {
    setInstallments((prev) => {
      const copy = [...prev]
      const cur = copy[index]
      const nextStatus = cur.status === 'Pendente' ? 'Baixado' : 'Pendente'
      copy[index] = { ...cur, status: nextStatus }
      return copy
    })
  }

  // Manipulação de Anexos nos 3 grupos
  const handleUploadGroup = (
    category: 'drawings' | 'fiscal_orders' | 'others',
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const fileList = Array.from(files)
    fileList.forEach((f) => {
      const reader = new FileReader()
      reader.onload = () => {
        const dataUrl = reader.result as string
        const newItem: ProposalAttachmentItem = {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: f.name,
          size: f.size,
          category,
          uploadedAt: new Date().toISOString().slice(0, 10),
          file_data: dataUrl,
        }
        if (category === 'drawings') {
          setDrawingsAttachments((prev) => [...prev, newItem])
        } else if (category === 'fiscal_orders') {
          setFiscalAttachments((prev) => [...prev, newItem])
        } else {
          setOtherAttachments((prev) => [...prev, newItem])
        }
      }
      reader.readAsDataURL(f)
    })

    if (category === 'drawings' && drawingsInputRef.current) drawingsInputRef.current.value = ''
    if (category === 'fiscal_orders' && fiscalInputRef.current) fiscalInputRef.current.value = ''
    if (category === 'others' && othersInputRef.current) othersInputRef.current.value = ''
  }

  const handleRemoveAttachment = (
    category: 'drawings' | 'fiscal_orders' | 'others',
    id: string,
  ) => {
    if (category === 'drawings') {
      setDrawingsAttachments((prev) => prev.filter((a) => a.id !== id))
    } else if (category === 'fiscal_orders') {
      setFiscalAttachments((prev) => prev.filter((a) => a.id !== id))
    } else {
      setOtherAttachments((prev) => prev.filter((a) => a.id !== id))
    }
  }

  // Cancela a OS registrando motivo obrigatório e validando senha de gerente/admin
  const handleConfirmCancelOrder = async () => {
    if (!id || id === 'novo') return
    const trimmed = cancelReason.trim()
    if (!trimmed) {
      toast({
        title: 'Motivo obrigatório',
        description: 'Informe o motivo do cancelamento da ordem de serviço.',
        variant: 'destructive',
      })
      return
    }

    if (!selectedManagerOrAdminEmail) {
      toast({
        title: 'Autorizador obrigatório',
        description: 'Selecione o gerente ou administrador autorizador.',
        variant: 'destructive',
      })
      return
    }

    if (!managerPassword) {
      toast({
        title: 'Senha obrigatória',
        description: 'Digite a senha do gerente ou administrador para autorizar o cancelamento.',
        variant: 'destructive',
      })
      return
    }

    setCancelling(true)
    try {
      const passResult = await verifyManagerOrAdminPassword(
        selectedManagerOrAdminEmail,
        managerPassword,
      )

      if (!passResult.valid) {
        toast({
          title: 'Autorização recusada',
          description:
            passResult.error || 'Senha inválida ou sem permissão de gerente/administrador.',
          variant: 'destructive',
        })
        setCancelling(false)
        return
      }

      const updated = await cancelServiceOrder(id, trimmed)
      setOrderRecord(updated)
      setStatus('cancelada')
      toast({
        title: 'Ordem de Serviço cancelada',
        description: `A ordem ${officialNumber} foi cancelada com autorização de ${passResult.authorizedBy || selectedManagerOrAdminEmail}.`,
      })
      setCancelModalOpen(false)
      setCancelReason('')
      setManagerPassword('')
    } catch (err: any) {
      toast({
        title: 'Erro ao cancelar OS',
        description: err?.message || 'Falha ao cancelar a ordem de serviço.',
        variant: 'destructive',
      })
    } finally {
      setCancelling(false)
    }
  }

  // Salvar OS (Criar ou Atualizar)
  const handleSaveOrder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()

    if (isCancelled) {
      toast({
        title: 'Ordem cancelada',
        description: 'Ordem de serviço cancelada — não é possível editar.',
        variant: 'destructive',
      })
      return
    }

    if (!clientId) {
      toast({
        title: 'Cliente obrigatório',
        description: 'Selecione ou adicione um cliente para a ordem de serviço.',
        variant: 'destructive',
      })
      return
    }

    // Regra de faturamento: verificar liberação do cliente
    if (selectedClient && !selectedClient.billing_released) {
      toast({
        title: 'Faturamento não liberado',
        description:
          'Este cliente está marcado como "Somente à vista". É necessária liberação de faturamento pelo Financeiro para gerar Ordem de Serviço faturada.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      const allAttachments = [...drawingsAttachments, ...fiscalAttachments, ...otherAttachments]

      const payload: Partial<ServiceOrderModel> = {
        number: officialNumber,
        order_seq: orderSeq,
        order_year: orderYear,
        client: clientId,
        status,
        commercial_status: commercialStatus,
        service_type: serviceType,
        ref_proposal_number: refProposalNumber.trim(),
        execution_deadline: executionDeadline.trim(),
        due_date: issueDate ? new Date(issueDate).toISOString() : undefined,
        issue_date: issueDate ? new Date(issueDate).toISOString() : undefined,
        payment_term: paymentTerm.trim(),
        authorization_status: authorizationStatus,
        order_responsible: orderResponsible.trim(),
        purchase_order_number: purchaseOrderNumber.trim(),
        invoice_number: invoiceNumber.trim(),
        invoice_type: invoiceType,
        frete,
        frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
        frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome.trim() : '',
        frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca.trim() : '',
        frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf.trim() : '',
        frete_terceirizado_telefone:
          frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone.trim() : '',
        transporte_id: transporteId || undefined,
        transporte_nome: transporteNome.trim().toUpperCase() || undefined,
        numero_coleta: numeroColeta.trim().toUpperCase() || undefined,
        data_pedido_coleta: dataPedidoColeta || undefined,
        nome_atendente: nomeAtendente.trim().toUpperCase() || undefined,
        valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
        quant_volumes: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
        total_volume: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
        total_peso: volumeItems.reduce((acc, row) => {
          const q = Number(row.quantidade) || 0
          const p = Number(row.peso) || 0
          return acc + (p > 0 ? (q > 0 ? q * p : p) : 0)
        }, 0),
        volume_items: volumeItems,
        items,
        total: totalAmount,
        value_composition: {
          itemsComposition: itemsCostComposition,
        },
        installments_data: installments,
        attachments_data: allAttachments,
        notes: notes.trim(),
        description: `Ordem de Serviço ${officialNumber} - ${serviceType}`,
        responsible: orderResponsible.trim() || user?.name || 'MRT Busmar',
      }

      let saved: ServiceOrderModel
      const currentUserName = (user?.name || user?.email || 'SISTEMA').toUpperCase().trim()

      if (isEditing && id) {
        // Monta o diff campo a campo com a versão anterior (orderRecord)
        const diffChanges: string[] = []
        const prev = orderRecord

        if (prev) {
          // 1. Status operacional
          const prevStatus = (prev.status || '').trim().toUpperCase()
          const nextStatus = (status || '').trim().toUpperCase()
          if (prevStatus && nextStatus && prevStatus !== nextStatus) {
            diffChanges.push(`STATUS OPERACIONAL: ${prevStatus} → ${nextStatus}`)
          }

          // 2. Status comercial
          const prevComm = (prev.commercial_status || '').trim().toUpperCase()
          const nextComm = (commercialStatus || '').trim().toUpperCase()
          if (prevComm && nextComm && prevComm !== nextComm) {
            diffChanges.push(`STATUS COMERCIAL: ${prevComm} → ${nextComm}`)
          }

          // 3. Cliente
          const prevClient = prev.client || ''
          if (prevClient && clientId && prevClient !== clientId) {
            const oldClientObj = clients.find((c) => c.id === prevClient)
            const newClientObj = clients.find((c) => c.id === clientId)
            const oldClientName = (oldClientObj?.name || prevClient).toUpperCase()
            const newClientName = (newClientObj?.name || clientId).toUpperCase()
            diffChanges.push(`CLIENTE: ${oldClientName} → ${newClientName}`)
          }

          // 4. Valor Total
          const prevTotal = Number(prev.total) || 0
          if (Math.abs(prevTotal - totalAmount) >= 0.01) {
            diffChanges.push(
              `VALOR TOTAL: ${formatCurrencyBRL(prevTotal)} → ${formatCurrencyBRL(totalAmount)}`,
            )
          }

          // 5. Quantidade de Itens ou alteração nos itens
          const prevItems = Array.isArray(prev.items) ? (prev.items as ProposalItem[]) : []
          if (prevItems.length !== items.length) {
            diffChanges.push(`ITENS: ${prevItems.length} ITEM(NS) → ${items.length} ITEM(NS)`)
          } else {
            const itemsChanged = items.some((it, idx) => {
              const pit = prevItems[idx]
              if (!pit) return true
              return (
                (it.name || '').trim().toUpperCase() !== (pit.name || '').trim().toUpperCase() ||
                Number(it.unitPrice || 0) !== Number(pit.unitPrice || 0) ||
                Number(it.quantity || 0) !== Number(pit.quantity || 0)
              )
            })
            if (itemsChanged) {
              diffChanges.push(`ITENS: DETALHAMENTO DE ITENS ATUALIZADO`)
            }
          }

          // 6. Frete / Transporte
          const prevFrete = (prev.frete || '').trim().toUpperCase()
          const nextFrete = (frete || '').trim().toUpperCase()
          if (prevFrete && nextFrete && prevFrete !== nextFrete) {
            diffChanges.push(`FRETE: ${prevFrete} → ${nextFrete}`)
          }
          const prevTranspNome = ((prev as any).transporte_nome || '').trim().toUpperCase()
          const nextTranspNome = (transporteNome || '').trim().toUpperCase()
          if (prevTranspNome !== nextTranspNome && (prevTranspNome || nextTranspNome)) {
            diffChanges.push(
              `TRANSPORTADORA: ${prevTranspNome || 'NÃO DEFINIDA'} → ${nextTranspNome || 'NÃO DEFINIDA'}`,
            )
          }
          const prevValorTransp = Number((prev as any).valor_transporte) || 0
          if (Math.abs(prevValorTransp - valorTransporte) >= 0.01) {
            diffChanges.push(
              `VALOR TRANSPORTE: ${formatCurrencyBRL(prevValorTransp)} → ${formatCurrencyBRL(valorTransporte)}`,
            )
          }

          // 7. Prazo de Execução
          const prevDeadline = (prev.execution_deadline || prev.due_date || '').trim().toUpperCase()
          const nextDeadline = (executionDeadline || '').trim().toUpperCase()
          if (prevDeadline && nextDeadline && prevDeadline !== nextDeadline) {
            diffChanges.push(`PRAZO: ${prevDeadline} → ${nextDeadline}`)
          }

          // 8. Condição de Pagamento
          const prevPay = (prev.payment_term || '').trim().toUpperCase()
          const nextPay = (paymentTerm || '').trim().toUpperCase()
          if (prevPay && nextPay && prevPay !== nextPay) {
            diffChanges.push(`PAGAMENTO: ${prevPay} → ${nextPay}`)
          }

          // 9. Tipo de Serviço
          const prevSvcType = (prev.service_type || '').trim().toUpperCase()
          const nextSvcType = (serviceType || '').trim().toUpperCase()
          if (prevSvcType && nextSvcType && prevSvcType !== nextSvcType) {
            diffChanges.push(`TIPO DE SERVIÇO: ${prevSvcType} → ${nextSvcType}`)
          }
        }

        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
          syncedPropInfo = await syncOrderToLinkedProposal(id, {
            ...payload,
            client: clientId,
            items,
            total: totalAmount,
            value_composition: {
              itemsComposition: itemsCostComposition,
            },
            execution_deadline: executionDeadline.trim(),
            frete,
            frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
            frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome.trim() : '',
            frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca.trim() : '',
            frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf.trim() : '',
            frete_terceirizado_telefone:
              frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone.trim() : '',
            transporte_id: transporteId || undefined,
            transporte_nome: transporteNome.trim().toUpperCase() || undefined,
            numero_coleta: numeroColeta.trim().toUpperCase() || undefined,
            data_pedido_coleta: dataPedidoColeta || undefined,
            nome_atendente: nomeAtendente.trim().toUpperCase() || undefined,
            valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
            quant_volumes: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
            total_volume: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
            total_peso: volumeItems.reduce((acc, row) => {
              const q = Number(row.quantidade) || 0
              const p = Number(row.peso) || 0
              return acc + (p > 0 ? (q > 0 ? q * p : p) : 0)
            }, 0),
            volume_items: volumeItems,
            payment_term: paymentTerm.trim(),
            installments_data: installments,
            ref_proposal_number: refProposalNumber.trim(),
          })
        } catch (syncErr) {
          console.warn('Falha na sincronização OS -> Proposta vinculada:', syncErr)
          toast({
            title: 'Aviso de sincronização',
            description: 'OS salva, mas houve falha ao atualizar a proposta vinculada.',
            variant: 'destructive',
          })
        }

        const successDesc = syncedPropInfo
          ? `OS salva — Proposta nº ${syncedPropInfo.proposalNumber} atualizada automaticamente.`
          : `${formatOrderOfficialNumber(saved.number, saved.order_seq, saved.order_year)} salva com sucesso.`

        toast({
          title: 'Ordem de Serviço atualizada',
          description: successDesc,
        })
        setPostSaveSendModalOpen(true)
      } else {
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        if (refProposalNumber && refProposalNumber.trim()) {
          try {
            const syncedProp = await syncOrderToLinkedProposal(saved.id, {
              ...payload,
              client: clientId,
              items,
              total: totalAmount,
              value_composition: {
                itemsComposition: itemsCostComposition,
              },
              execution_deadline: executionDeadline.trim(),
              frete,
              frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
              frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome.trim() : '',
              frete_terceirizado_placa:
                frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca.trim() : '',
              frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf.trim() : '',
              frete_terceirizado_telefone:
                frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone.trim() : '',
              transporte_id: transporteId || undefined,
              transporte_nome: transporteNome.trim().toUpperCase() || undefined,
              numero_coleta: numeroColeta.trim().toUpperCase() || undefined,
              data_pedido_coleta: dataPedidoColeta || undefined,
              nome_atendente: nomeAtendente.trim().toUpperCase() || undefined,
              valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
              quant_volumes: volumeItems.reduce(
                (acc, row) => acc + (Number(row.quantidade) || 0),
                0,
              ),
              total_volume: volumeItems.reduce(
                (acc, row) => acc + (Number(row.quantidade) || 0),
                0,
              ),
              total_peso: volumeItems.reduce((acc, row) => {
                const q = Number(row.quantidade) || 0
                const p = Number(row.peso) || 0
                return acc + (p > 0 ? (q > 0 ? q * p : p) : 0)
              }, 0),
              volume_items: volumeItems,
              payment_term: paymentTerm.trim(),
              installments_data: installments,
              ref_proposal_number: refProposalNumber.trim(),
            })
            if (syncedProp) {
              toast({
                title: 'Sincronização realizada',
                description: `Proposta nº ${syncedProp.proposalNumber} sincronizada com esta nova OS.`,
              })
            }
          } catch {
            // Ignora falha de sincronização na criação inicial
          }
        }

        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }
=======
        toast({
          title: 'Ordem de Serviço gerada',
          description: `${formatOrderOfficialNumber(saved.number, saved.order_seq, saved.order_year)} cadastrada com sucesso e títulos de contas a receber gerados no Financeiro.`,
        })
        setPostSaveSendModalOpen(true)
        navigate(`/ordens-servico/${saved.id}`, { replace: true })
      }

      setOrderRecord(saved)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar OS',
        description: err?.message || 'Falha ao salvar a ordem de serviço.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // Excluir OS
  const handleDeleteOrder = async () => {
=======
        toast({
          title: 'Ordem de Serviço gerada',
          description: `${formatOrderOfficialNumber(saved.number, saved.order_seq, saved.order_year)} cadastrada com sucesso e títulos de contas a receber gerados no Financeiro.`,
        })
        setPostSaveSendModalOpen(true)
        navigate(`/ordens-servico/${saved.id}`, { replace: true })
      }

      setOrderRecord(saved)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar OS',
        description: err?.message || 'Falha ao salvar a ordem de serviço.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // Excluir OS
  const handleDeleteOrder = async () => {
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }
=======
        toast({
          title: 'Ordem de Serviço gerada',
          description: `${formatOrderOfficialNumber(saved.number, saved.order_seq, saved.order_year)} cadastrada com sucesso e títulos de contas a receber gerados no Financeiro.`,
        })
        setPostSaveSendModalOpen(true)
        navigate(`/ordens-servico/${saved.id}`, { replace: true })
      }

      setOrderRecord(saved)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar OS',
        description: err?.message || 'Falha ao salvar a ordem de serviço.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // Excluir OS
  const handleDeleteOrder = async () => {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }
=======
      setOrderRecord(saved)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar OS',
        description: err?.message || 'Falha ao salvar a ordem de serviço.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }
=======
          // 8. Condição de Pagamento
          const prevPay = (prev.payment_term || '').trim().toUpperCase()
          const nextPay = (paymentTerm || '').trim().toUpperCase()
          if (prevPay && nextPay && prevPay !== nextPay) {
            diffChanges.push(`PAGAMENTO: ${prevPay} → ${nextPay}`)
          }

          // 9. Tipo de Serviço
          const prevSvcType = (prev.service_type || '').trim().toUpperCase()
          const nextSvcType = (serviceType || '').trim().toUpperCase()
          if (prevSvcType && nextSvcType && prevSvcType !== nextSvcType) {
            diffChanges.push(`TIPO DE SERVIÇO: ${prevSvcType} → ${nextSvcType}`)
          }
        }
=======
          // 6. Frete / Transporte
          const prevFrete = (prev.frete || '').trim().toUpperCase()
          const nextFrete = (frete || '').trim().toUpperCase()
          if (prevFrete && nextFrete && prevFrete !== nextFrete) {
            diffChanges.push(`FRETE: ${prevFrete} → ${nextFrete}`)
          }
          const prevTranspNome = ((prev as any).transporte_nome || '').trim().toUpperCase()
          const nextTranspNome = (transporteNome || '').trim().toUpperCase()
          if (prevTranspNome !== nextTranspNome && (prevTranspNome || nextTranspNome)) {
            diffChanges.push(
              `TRANSPORTADORA: ${prevTranspNome || 'NÃO DEFINIDA'} → ${nextTranspNome || 'NÃO DEFINIDA'}`,
            )
          }
          const prevValorTransp = Number((prev as any).valor_transporte) || 0
          if (Math.abs(prevValorTransp - valorTransporte) >= 0.01) {
            diffChanges.push(
              `VALOR TRANSPORTE: ${formatCurrencyBRL(prevValorTransp)} → ${formatCurrencyBRL(valorTransporte)}`,
            )
          }

          // 7. Prazo de Execução
          const prevDeadline = (prev.execution_deadline || prev.due_date || '').trim().toUpperCase()
          const nextDeadline = (executionDeadline || '').trim().toUpperCase()
          if (prevDeadline && nextDeadline && prevDeadline !== nextDeadline) {
            diffChanges.push(`PRAZO: ${prevDeadline} → ${nextDeadline}`)
          }

          // 8. Condição de Pagamento
          const prevPay = (prev.payment_term || '').trim().toUpperCase()
          const nextPay = (paymentTerm || '').trim().toUpperCase()
          if (prevPay && nextPay && prevPay !== nextPay) {
            diffChanges.push(`PAGAMENTO: ${prevPay} → ${nextPay}`)
          }

          // 9. Tipo de Serviço
          const prevSvcType = (prev.service_type || '').trim().toUpperCase()
          const nextSvcType = (serviceType || '').trim().toUpperCase()
          if (prevSvcType && nextSvcType && prevSvcType !== nextSvcType) {
            diffChanges.push(`TIPO DE SERVIÇO: ${prevSvcType} → ${nextSvcType}`)
          }
        }
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }
=======
          // 8. Condição de Pagamento
          const prevPay = (prev.payment_term || '').trim().toUpperCase()
          const nextPay = (paymentTerm || '').trim().toUpperCase()
          if (prevPay && nextPay && prevPay !== nextPay) {
            diffChanges.push(`PAGAMENTO: ${prevPay} → ${nextPay}`)
          }

        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
          syncedPropInfo = await syncOrderToLinkedProposal(id, {
            ...payload,
            client: clientId,
            items,
            total: totalAmount,
            value_composition: {
              itemsComposition: itemsCostComposition,
            },
            execution_deadline: executionDeadline.trim(),
            frete,
            frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
            frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome.trim() : '',
            frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca.trim() : '',
            frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf.trim() : '',
            frete_terceirizado_telefone:
              frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone.trim() : '',
            transporte_id: transporteId || undefined,
            transporte_nome: transporteNome.trim().toUpperCase() || undefined,
            numero_coleta: numeroColeta.trim().toUpperCase() || undefined,
            data_pedido_coleta: dataPedidoColeta || undefined,
            nome_atendente: nomeAtendente.trim().toUpperCase() || undefined,
            valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
            quant_volumes: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
            total_volume: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
            total_peso: volumeItems.reduce((acc, row) => {
              const q = Number(row.quantidade) || 0
              const p = Number(row.peso) || 0
              return acc + (p > 0 ? (q > 0 ? q * p : p) : 0)
            }, 0),
            volume_items: volumeItems,
            payment_term: paymentTerm.trim(),
            installments_data: installments,
            ref_proposal_number: refProposalNumber.trim(),
          })
        } catch (syncErr) {
          console.warn('Falha na sincronização OS -> Proposta vinculada:', syncErr)
          toast({
            title: 'Aviso de sincronização',
            description: 'OS salva, mas houve falha ao atualizar a proposta vinculada.',
            variant: 'destructive',
          })
        }

        const successDesc = syncedPropInfo
          ? `OS salva — Proposta nº ${syncedPropInfo.proposalNumber} atualizada automaticamente.`
          : `${formatOrderOfficialNumber(saved.number, saved.order_seq, saved.order_year)} salva com sucesso.`

        toast({
          title: 'Ordem de Serviço atualizada',
          description: successDesc,
        })
        setPostSaveSendModalOpen(true)
      } else {
        saved = await createServiceOrder(payload)
=======
          // 9. Tipo de Serviço
          const prevSvcType = (prev.service_type || '').trim().toUpperCase()
          const nextSvcType = (serviceType || '').trim().toUpperCase()
          if (prevSvcType && nextSvcType && prevSvcType !== nextSvcType) {
            diffChanges.push(`TIPO DE SERVIÇO: ${prevSvcType} → ${nextSvcType}`)
          }
        }

        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
          syncedPropInfo = await syncOrderToLinkedProposal(id, {
            ...payload,
            client: clientId,
            items,
            total: totalAmount,
            value_composition: {
              itemsComposition: itemsCostComposition,
            },
            execution_deadline: executionDeadline.trim(),
            frete,
            frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
            frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome.trim() : '',
            frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca.trim() : '',
            frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf.trim() : '',
            frete_terceirizado_telefone:
              frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone.trim() : '',
            transporte_id: transporteId || undefined,
            transporte_nome: transporteNome.trim().toUpperCase() || undefined,
            numero_coleta: numeroColeta.trim().toUpperCase() || undefined,
            data_pedido_coleta: dataPedidoColeta || undefined,
            nome_atendente: nomeAtendente.trim().toUpperCase() || undefined,
            valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
            quant_volumes: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
            total_volume: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
            total_peso: volumeItems.reduce((acc, row) => {
              const q = Number(row.quantidade) || 0
              const p = Number(row.peso) || 0
              return acc + (p > 0 ? (q > 0 ? q * p : p) : 0)
            }, 0),
            volume_items: volumeItems,
            payment_term: paymentTerm.trim(),
            installments_data: installments,
            ref_proposal_number: refProposalNumber.trim(),
          })
        } catch (syncErr) {
          console.warn('Falha na sincronização OS -> Proposta vinculada:', syncErr)
          toast({
            title: 'Aviso de sincronização',
            description: 'OS salva, mas houve falha ao atualizar a proposta vinculada.',
            variant: 'destructive',
          })
        }

        const successDesc = syncedPropInfo
          ? `OS salva — Proposta nº ${syncedPropInfo.proposalNumber} atualizada automaticamente.`
          : `${formatOrderOfficialNumber(saved.number, saved.order_seq, saved.order_year)} salva com sucesso.`

        toast({
          title: 'Ordem de Serviço atualizada',
          description: successDesc,
        })
        setPostSaveSendModalOpen(true)
      } else {
        saved = await createServiceOrder(payload)=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
          syncedPropInfo = await syncOrderToLinkedProposal(id, {
=======
          // 8. Condição de Pagamento
          const prevPay = (prev.payment_term || '').trim().toUpperCase()
          const nextPay = (paymentTerm || '').trim().toUpperCase()
          if (prevPay && nextPay && prevPay !== nextPay) {
            diffChanges.push(`PAGAMENTO: ${prevPay} → ${nextPay}`)
          }

          // 9. Tipo de Serviço
          const prevSvcType = (prev.service_type || '').trim().toUpperCase()
          const nextSvcType = (serviceType || '').trim().toUpperCase()
          if (prevSvcType && nextSvcType && prevSvcType !== nextSvcType) {
            diffChanges.push(`TIPO DE SERVIÇO: ${prevSvcType} → ${nextSvcType}`)
          }
        }

        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
          syncedPropInfo = await syncOrderToLinkedProposal(id, {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
          syncedPropInfo = await syncOrderToLinkedProposal(id, {
=======
          // 9. Tipo de Serviço
          const prevSvcType = (prev.service_type || '').trim().toUpperCase()
          const nextSvcType = (serviceType || '').trim().toUpperCase()
          if (prevSvcType && nextSvcType && prevSvcType !== nextSvcType) {
            diffChanges.push(`TIPO DE SERVIÇO: ${prevSvcType} → ${nextSvcType}`)
          }
        }

        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
          syncedPropInfo = await syncOrderToLinkedProposal(id, {
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
          syncedPropInfo = await syncOrderToLinkedProposal(id, {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
          syncedPropInfo = await syncOrderToLinkedProposal(id, {
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
=======
        saved = await createServiceOrder(payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
=======
<<<<<<< SEARCH
        saved = await createServiceOrder(payload)

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
=======
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
          syncedPropInfo = await syncOrderToLinkedProposal(id, {
            ...payload,
            client: clientId,
            items,
            total: totalAmount,
            value_composition: {
              itemsComposition: itemsCostComposition,
            },
            execution_deadline: executionDeadline.trim(),
            frete,
            frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
            frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome.trim() : '',
            frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca.trim() : '',
            frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf.trim() : '',
            frete_terceirizado_telefone:
              frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone.trim() : '',
            transporte_id: transporteId || undefined,
            transporte_nome: transporteNome.trim().toUpperCase() || undefined,
            numero_coleta: numeroColeta.trim().toUpperCase() || undefined,
            data_pedido_coleta: dataPedidoColeta || undefined,
            nome_atendente: nomeAtendente.trim().toUpperCase() || undefined,
            valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
            quant_volumes: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
            total_volume: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
            total_peso: volumeItems.reduce((acc, row) => {
              const q = Number(row.quantidade) || 0
              const p = Number(row.peso) || 0
              return acc + (p > 0 ? (q > 0 ? q * p : p) : 0)
            }, 0),
            volume_items: volumeItems,
            payment_term: paymentTerm.trim(),
            installments_data: installments,
            ref_proposal_number: refProposalNumber.trim(),
          })
        } catch (syncErr) {
          console.warn('Falha na sincronização OS -> Proposta vinculada:', syncErr)
          toast({
            title: 'Aviso de sincronização',
            description: 'OS salva, mas houve falha ao atualizar a proposta vinculada.',
            variant: 'destructive',
          })
        }

        const successDesc = syncedPropInfo
          ? `OS salva — Proposta nº ${syncedPropInfo.proposalNumber} atualizada automaticamente.`
          : `${formatOrderOfficialNumber(saved.number, saved.order_seq, saved.order_year)} salva com sucesso.`

        toast({
          title: 'Ordem de Serviço atualizada',
          description: successDesc,
        })
        setPostSaveSendModalOpen(true)
      } else {
        saved = await createServiceOrder(payload)

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        if (refProposalNumber && refProposalNumber.trim()) {
          try {
            const syncedProp = await syncOrderToLinkedProposal(saved.id, {
              ...payload,
              client: clientId,
              items,
              total: totalAmount,
              value_composition: {
                itemsComposition: itemsCostComposition,
              },
              execution_deadline: executionDeadline.trim(),
              frete,
              frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
              frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome.trim() : '',
              frete_terceirizado_placa:
                frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca.trim() : '',
              frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf.trim() : '',
              frete_terceirizado_telefone:
                frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone.trim() : '',
              transporte_id: transporteId || undefined,
              transporte_nome: transporteNome.trim().toUpperCase() || undefined,
              numero_coleta: numeroColeta.trim().toUpperCase() || undefined,
              data_pedido_coleta: dataPedidoColeta || undefined,
              nome_atendente: nomeAtendente.trim().toUpperCase() || undefined,
              valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
              quant_volumes: volumeItems.reduce(
                (acc, row) => acc + (Number(row.quantidade) || 0),
                0,
              ),
              total_volume: volumeItems.reduce(
                (acc, row) => acc + (Number(row.quantidade) || 0),
                0,
              ),
              total_peso: volumeItems.reduce((acc, row) => {
                const q = Number(row.quantidade) || 0
                const p = Number(row.peso) || 0
                return acc + (p > 0 ? (q > 0 ? q * p : p) : 0)
              }, 0),
              volume_items: volumeItems,
              payment_term: paymentTerm.trim(),
              installments_data: installments,
              ref_proposal_number: refProposalNumber.trim(),
            })
            if (syncedProp) {
              toast({
                title: 'Sincronização realizada',
                description: `Proposta nº ${syncedProp.proposalNumber} sincronizada com esta nova OS.`,
              })
            }
          } catch {
            // Ignora falha de sincronização na criação inicial
          }
        }

        // Geração automática de Contas a Receber no Financeiro para a nova OS
        try {
          await generateReceivablesFromServiceOrder({
            orderId: saved.id,
            orderNumber: formatOrderOfficialNumber(saved.number, saved.order_seq, saved.order_year),
            client: clientId,
            total: totalAmount,
            paymentTerm: paymentTerm.trim(),
            installmentsData: installments,
            refProposalNumber: refProposalNumber.trim() || undefined,
            issueDate: issueDate || new Date().toISOString(),
            responsibleName: user?.name || user?.email || 'Comercial',
          })
        } catch (finErr) {
          console.warn('Erro ao gerar Contas a Receber da nova OS:', finErr)
        }

        toast({
          title: 'Ordem de Serviço gerada',
          description: `${formatOrderOfficialNumber(saved.number, saved.order_seq, saved.order_year)} cadastrada com sucesso e títulos de contas a receber gerados no Financeiro.`,
        })
        setPostSaveSendModalOpen(true)
        navigate(`/ordens-servico/${saved.id}`, { replace: true })
      }

      setOrderRecord(saved)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar OS',
        description: err?.message || 'Falha ao salvar a ordem de serviço.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // Excluir OS
  const handleDeleteOrder = async () => {
    if (!id) return
    setDeleting(true)
    try {
      await deleteServiceOrder(id)
      toast({
        title: 'Ordem de Serviço excluída',
        description: 'A OS foi removida com sucesso.',
      })
      navigate('/ordens-servico')
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir OS',
        description: err?.message || 'Falha ao remover a OS.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
      setDeleteModalOpen(false)
    }
  }

  // Disparo de Impressão (com e sem valor) + diálogo pós-impressão seguro
  const handlePrint = (hidePrices: boolean) => {
    setPrintHidePrices(hidePrices)
    setPostPrintDialogOpen(false)
    setTimeout(() => {
      window.print()
      if (!hidePrices) {
        setTimeout(() => {
          setPostPrintDialogOpen(true)
        }, 300)
      }
    }, 250)
  }

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="h-8 w-8 animate-spin rounded-full text-[#5B8C51] mx-auto mb-2" />
        <p className="text-xs text-[#6E7A68]">Carregando ordem de serviço...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-12">
      {/* Visualização de Impressão (oculta na tela normal, visível ao imprimir) */}
      <div className="hidden print:block">
        <OrderPrintView
          ref={printAreaRef}
          order={{
            ...(orderRecord || ({} as any)),
            number: officialNumber,
            order_seq: orderSeq,
            order_year: orderYear,
            client: clientId,
            total: totalAmount,
            issue_date: issueDate,
            execution_deadline: executionDeadline,
            service_type: serviceType,
            ref_proposal_number: refProposalNumber,
            purchase_order_number: purchaseOrderNumber,
            order_responsible: orderResponsible,
            invoice_number: invoiceNumber,
            invoice_type: invoiceType,
            frete,
            frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
            frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome : '',
            frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca : '',
            frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf : '',
            frete_terceirizado_telefone: frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone : '',
            notes,
            items,
            installments_data: installments,
            expand: { client: selectedClient },
          }}
          hidePrices={printHidePrices || !canViewValues}
          hidePaymentTerms={!canViewPaymentTerms}
        />
      </div>

      {/* CABEÇALHO DA PÁGINA */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link
                to="/ordens-servico"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B8C51] hover:text-[#3F6B37]"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Voltar para Ordens de Serviço
              </Link>
              <span className="text-xs text-[#8FB887]">/</span>
              <span className="text-xs font-bold text-[#3F6B37] uppercase tracking-wider">
                {isEditing ? 'Edição Técnica OS' : 'Nova Ordem de Serviço'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E]">
                {officialNumber}
              </h1>
              {(() => {
                const s = getCommercialStatusStyle(commercialStatus)
                return commercialStatus ? (
                  <span
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border"
                    style={{ backgroundColor: s.bg, borderColor: s.border, color: s.text }}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                    {commercialStatus}
                    {authorizationStatus && authorizationStatus !== commercialStatus && (
                      <span
                        className="text-[10px] font-normal opacity-80 border-l pl-1.5 ml-0.5"
                        style={{ borderColor: s.border }}
                      >
                        {authorizationStatus}
                      </span>
                    )}
                  </span>
                ) : null
              })()}

              {/* Badge Cancelado */}
              {isCancelled && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-[#FDF0EE] text-[#C76A5A] border border-[#F6C6C0]">
                  <X className="h-3.5 w-3.5 stroke-[2.5]" />
                  Cancelado
                </span>
              )}
            </div>
            <p className="text-xs text-[#6E7A68]">
              Ficha técnica da Ordem de Serviço (OS) · MRT Busmar Corte e Dobra RJ
            </p>
          </div>

          {/* Botões de Ação no Topo: Voltar, Salvar, Imprimir, Reenviar (só-ícone h-9 w-9 p-0) */}
          <div className="flex flex-wrap items-center gap-2 pt-2 lg:pt-0">
            {/* Voltar */}
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => navigate('/ordens-servico')}
              className="h-9 w-9 p-0 rounded-xl border-[#DCE8D6] text-[#22301E] hover:bg-[#F4F8F2] shadow-2xs"
              title="Voltar para Ordens de Serviço"
              aria-label="Voltar para Ordens de Serviço"
            >
              <ArrowLeft className="h-4 w-4 text-[#3F6B37]" />
            </Button>

            {/* Salvar */}
            {!isCancelled && (isEditing ? canUpdate : canAdd) && (
              <Button
                type="button"
                size="icon"
                disabled={saving}
                onClick={handleSaveOrder}
                className="h-9 w-9 p-0 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white shadow-[0_4px_14px_rgba(91,140,81,0.25)]"
                title="Salvar Ordem de Serviço"
                aria-label="Salvar Ordem de Serviço"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
              </Button>
            )}

            {/* Imprimir */}
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => handlePrint(false)}
              className="h-9 w-9 p-0 rounded-xl border-[#DCE8D6] text-[#22301E] hover:bg-[#F4F8F2] shadow-2xs"
              title="Imprimir Ordem de Serviço"
              aria-label="Imprimir Ordem de Serviço"
            >
              <Printer className="h-4 w-4 text-[#5B8C51]" />
            </Button>

            {/* Imprimir Etiqueta */}
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setLabelModalOpen(true)}
              className="h-9 w-9 p-0 rounded-xl border-[#8FB887] text-[#2D5A27] bg-[#FAFDF9] hover:bg-[#EDF4E9] shadow-2xs"
              title="Imprimir Etiqueta da Ordem de Serviço"
              aria-label="Imprimir Etiqueta da Ordem de Serviço"
            >
              <Tag className="h-4 w-4 text-[#5B8C51]" />
            </Button>

            {/* Reenviar (DropdownMenu com WhatsApp e E-mail) */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 p-0 rounded-xl border-[#DCE8D6] text-[#22301E] hover:bg-[#F4F8F2] shadow-2xs"
                  title="Reenviar Ordem de Serviço"
                  aria-label="Reenviar Ordem de Serviço"
                >
                  <Send className="h-4 w-4 text-[#3F6B37]" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-2xl border-[#DCE8D6] w-48">
                <DropdownMenuItem
                  onClick={() => {
                    const client = selectedClient || orderRecord?.expand?.client
                    const currentOrder: ServiceOrderModel = {
                      ...(orderRecord || ({} as any)),
                      number: officialNumber,
                      order_seq: orderSeq,
                      order_year: orderYear,
                      client: clientId,
                      status,
                      commercial_status: commercialStatus,
                      service_type: serviceType,
                      execution_deadline: executionDeadline,
                      total: totalAmount,
                      items,
                      notes,
                      expand: { client },
                    } as any
                    const url = buildOrderFinishedWhatsAppUrl(
                      currentOrder,
                      client,
                      user?.name || 'Equipe MRT Busmar',
                      customNotificationTemplate,
                    )
                    if (url) {
                      window.open(url, '_blank')
                      toast({
                        title: 'WhatsApp preparado',
                        description: 'Abrindo conversa para reenvio da OS...',
                      })
                    } else {
                      toast({
                        title: 'Telefone não encontrado',
                        description: 'Cliente sem WhatsApp/telefone cadastrado na ficha.',
                        variant: 'destructive',
                      })
                    }
                  }}
                  className="text-xs flex items-center gap-2 cursor-pointer font-medium py-2"
                >
                  <MessageCircle className="h-4 w-4 text-[#25D366]" />
                  <span>Reenviar WhatsApp</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    const client = selectedClient || orderRecord?.expand?.client
                    const currentOrder: ServiceOrderModel = {
                      ...(orderRecord || ({} as any)),
                      number: officialNumber,
                      order_seq: orderSeq,
                      order_year: orderYear,
                      client: clientId,
                      status,
                      commercial_status: commercialStatus,
                      service_type: serviceType,
                      execution_deadline: executionDeadline,
                      total: totalAmount,
                      items,
                      notes,
                      expand: { client },
                    } as any
                    const url = buildOrderFinishedMailtoUrl(
                      currentOrder,
                      client,
                      user?.name || 'Equipe MRT Busmar',
                      customNotificationTemplate,
                    )
                    if (url) {
                      window.location.href = url
                      toast({
                        title: 'E-mail preparado',
                        description: 'Abrindo cliente de e-mail para reenvio da OS...',
                      })
                    } else {
                      toast({
                        title: 'E-mail não encontrado',
                        description: 'Cliente sem e-mail cadastrado na ficha.',
                        variant: 'destructive',
                      })
                    }
                  }}
                  className="text-xs flex items-center gap-2 cursor-pointer font-medium py-2"
                >
                  <Mail className="h-4 w-4 text-[#5B8C51]" />
                  <span>Reenviar E-mail</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Botão Cancelar: visível se canCancel e não estiver já cancelada */}
            {isEditing && canCancel && !isCancelled && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => {
                  setCancelReason('')
                  setManagerPassword('')
                  if (managersAndAdminsList.length > 0 && !selectedManagerOrAdminEmail) {
                    setSelectedManagerOrAdminEmail(managersAndAdminsList[0].email)
                  }
                  setCancelModalOpen(true)
                }}
                className="h-9 w-9 p-0 rounded-xl border-[#F6C6C0] text-[#C76A5A] hover:bg-[#FDF0EE] shadow-2xs"
                title="Cancelar Ordem de Serviço"
                aria-label="Cancelar Ordem de Serviço"
              >
                <Ban className="h-4 w-4 text-[#C76A5A]" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* NAVEGAÇÃO POR ABAS: DADOS DA OS E HISTÓRICO DE ALTERAÇÕES */}
      <Tabs
        value={activeFormTab}
        onValueChange={(val) => setActiveFormTab(val as 'dados' | 'historico')}
        className="space-y-6 print:hidden"
      >
        <div className="flex items-center justify-between border-b border-[#DCE8D6] pb-2">
          <TabsList className="bg-[#EDF4E9] p-1 rounded-2xl border border-[#DCE8D6]">
            <TabsTrigger
              value="dados"
              className="rounded-xl px-5 py-2 text-xs font-bold uppercase tracking-wider data-[state=active]:bg-[#5B8C51] data-[state=active]:text-white data-[state=active]:shadow-xs flex items-center gap-2"
            >
              <Layers className="h-4 w-4" />
              DADOS
            </TabsTrigger>
            <TabsTrigger
              value="historico"
              className="rounded-xl px-5 py-2 text-xs font-bold uppercase tracking-wider data-[state=active]:bg-[#5B8C51] data-[state=active]:text-white data-[state=active]:shadow-xs flex items-center gap-2"
            >
              <HistoryIcon className="h-4 w-4" />
              HISTÓRICO
              {orderHistoryList.length > 0 && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-white/20 text-current ml-1">
                  {orderHistoryList.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        {/* ABA 1: DADOS (TODAS AS SEÇÕES ORIGINAIS DO FORMULÁRIO DA OS) */}
        <TabsContent value="dados" className="space-y-6 mt-0">
          <form onSubmit={handleSaveOrder} className="space-y-6">
        {/* BANNER DE PROPOSTA APROVADA PELO CLIENTE (com data e número) */}
        {(() => {
          const matchedProp = proposalsList.find(
            (p) =>
              (refProposalNumber &&
                (p.number === refProposalNumber ||
                  formatProposalOfficialNumber(p.number, p.proposal_seq, p.proposal_year) ===
                    refProposalNumber)) ||
              (orderRecord?.ref_proposal_number &&
                (p.number === orderRecord.ref_proposal_number ||
                  formatProposalOfficialNumber(p.number, p.proposal_seq, p.proposal_year) ===
                    orderRecord.ref_proposal_number)),
          )

          const isClientApproved =
            matchedProp?.client_response === 'Aprovado' ||
            (orderRecord?.notes && orderRecord.notes.includes('Aprovada pelo cliente')) ||
            (orderRecord?.description && orderRecord.description.includes('Aprovada pelo cliente'))

          const approvedDate =
            matchedProp?.client_response_date || matchedProp?.updated || orderRecord?.created

          if (!isClientApproved && !matchedProp?.client_response) return null

          return (
            <div className="rounded-3xl p-5 bg-[#E8F5E9] border border-[#A5D6A7] shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-[#2E7D32]">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-white flex items-center justify-center shrink-0 border border-[#A5D6A7] text-[#2E7D32]">
                  <Check className="h-6 w-6 stroke-[3]" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#1B5E20] flex items-center gap-2">
                    <span>Proposta Aprovada pelo Cliente</span>
                    {matchedProp && (
                      <span className="font-mono text-xs font-bold bg-white px-2 py-0.5 rounded-md border border-[#A5D6A7]">
                        {formatProposalOfficialNumber(
                          matchedProp.number,
                          matchedProp.proposal_seq,
                          matchedProp.proposal_year,
                        )}
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-[#2E7D32] mt-0.5">
                    Esta Ordem de Serviço foi gerada a partir da aprovação confirmada pelo cliente
                    através do link público da proposta.
                  </p>
                </div>
              </div>

              {approvedDate && (
                <div className="text-right sm:border-l sm:border-[#A5D6A7] sm:pl-4 shrink-0">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-[#1B5E20] block">
                    Data da Aprovação
                  </span>
                  <span className="text-xs font-semibold text-[#2E7D32]">
                    {new Date(approvedDate).toLocaleString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              )}
            </div>
          )
        })()}
        {/* CARD 1: DADOS GERAIS DO DOCUMENTO */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
          <div className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between">
            <div>
              <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                1. Dados da Ordem de Serviço (OS)
              </h2>
              <p className="text-xs text-[#6E7A68]">
                Identificação da OS, cliente e vinculação de proposta comercial
              </p>
            </div>
            <span className="text-[11px] font-mono text-[#5B8C51] bg-[#EDF4E9] px-2.5 py-1 rounded-lg font-bold">
              {officialNumber}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-3 space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">Ordem de Serviço nº</Label>
              <div className="h-11 px-3.5 rounded-xl bg-[#F4F7F2] border border-[#DCE8D6] flex items-center font-bold text-sm text-[#22301E] font-mono">
                {officialNumber}
              </div>
              <p className="text-[10px] text-[#6E7A68]">Sequencial por ano ({orderYear})</p>
            </div>

            <div className="md:col-span-6 space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-[#22301E]">
                  Cliente * <span className="font-normal text-[#6E7A68]">(empresa / tomador)</span>
                </Label>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setClientChoiceDialogOpen(true)}
                  className="h-7 px-2.5 rounded-lg border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 shadow-none"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Novo Cliente
                </Button>
              </div>

              <div>
                <Select value={clientId} onValueChange={setClientId}>
                  <SelectTrigger className="h-11 rounded-xl border-[#DCE8D6] bg-white text-xs font-bold text-[#22301E] focus:ring-[#5B8C51] w-full">
                    <SelectValue placeholder="Selecione o cliente..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6] max-h-72">
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id} className="text-xs font-medium">
                        <span className="font-bold text-[#22301E]">{c.name}</span>
                        {c.cnpj ? ` · CNPJ ${c.cnpj}` : ''}{' '}
                        {c.billing_released ? '✓ (Faturamento Liberado)' : '• (Somente À Vista)'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedClient && (
                <div className="text-[11px] text-[#6E7A68] flex items-center gap-3 pt-0.5">
                  <span className="flex items-center gap-1">
                    <Building className="h-3 w-3 text-[#5B8C51]" /> {selectedClient.city || 'RJ'} -{' '}
                    {selectedClient.state || 'RJ'}
                  </span>
                  <span>·</span>
                  <span>{selectedClient.phone || selectedClient.whatsapp || 'Sem tel'}</span>
                  <span>·</span>
                  <Link
                    to={`/clientes/${selectedClient.id}`}
                    target="_blank"
                    className="text-[#3F6B37] hover:underline inline-flex items-center gap-0.5"
                  >
                    Ver cadastro <ExternalLink className="h-2.5 w-2.5" />
                  </Link>
                  {!selectedClient.billing_released && (
                    <span className="text-[#C76A5A] font-bold flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" /> Faturamento pendente
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="order_issue_date" className="text-xs font-semibold text-[#22301E]">
                Data de Emissão *
              </Label>
              <Input
                id="order_issue_date"
                type="date"
                value={issueDate}
                onChange={(e) => handleIssueDateChange(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] bg-white text-xs font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="ref_prop" className="text-xs font-semibold text-[#22301E]">
                  Ref. Proposta de Serviço (PS)
                </Label>
                {proposalsList.length > 0 && (
                  <select
                    className="text-[10px] text-[#3F6B37] bg-transparent border-0 cursor-pointer underline"
                    onChange={(e) => {
                      if (e.target.value) handleSelectProposal(e.target.value)
                    }}
                    value=""
                  >
                    <option value="">Importar de PS...</option>
                    {proposalsList
                      .filter((p) => !clientId || p.client === clientId)
                      .map((p) => (
                        <option key={p.id} value={p.number}>
                          {p.number} - {formatCurrencyBRL(p.total)}
                        </option>
                      ))}
                  </select>
                )}
              </div>
              <Input
                id="ref_prop"
                type="text"
                placeholder="PS nº 0/00"
                value={refProposalNumber}
                onChange={(e) => setRefProposalNumber(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs font-mono"
              />
            </div>

            <div className="md:col-span-4 space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">Proposta Vinculada</Label>
              {(() => {
                const targetProposal = proposalsList.find(
                  (p) =>
                    p.number === refProposalNumber ||
                    formatProposalOfficialNumber(p.number, p.proposal_seq, p.proposal_year) ===
                      refProposalNumber,
                )
                const targetId = targetProposal?.id
                return targetId ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate(`/propostas/${targetId}`)}
                    className="w-full h-11 rounded-xl border-[#8FB887] bg-white text-[#2E7D32] hover:bg-[#EDF4E9] text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs"
                    title={`Abrir proposta vinculada ${refProposalNumber}`}
                  >
                    <ExternalLink className="h-4 w-4 text-[#5B8C51]" />
                    <span>Ver Proposta ({refProposalNumber || 'Vinculada'})</span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!refProposalNumber}
                    onClick={() => {
                      if (refProposalNumber) {
                        navigate(`/propostas?search=${encodeURIComponent(refProposalNumber)}`)
                      }
                    }}
                    className="w-full h-11 rounded-xl border-[#DCE8D6] bg-[#F8FAF7] text-[#6E7A68] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                    title={
                      refProposalNumber
                        ? 'Buscar proposta vinculada na lista'
                        : 'Informe o número da proposta ao lado para vincular'
                    }
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>
                      {refProposalNumber
                        ? `Proposta Vinculada (${refProposalNumber})`
                        : 'Nenhuma Proposta Vinculada'}
                    </span>
                  </Button>
                )
              })()}
            </div>

            <div className="md:col-span-4 space-y-1.5">
              <Label htmlFor="order_exec_deadline" className="text-xs font-semibold text-[#22301E]">
                Prazo de Execução
              </Label>
              <Input
                id="order_exec_deadline"
                type="text"
                placeholder="00 a 00 dias úteis"
                value={executionDeadline}
                onChange={(e) => setExecutionDeadline(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>
          </div>

          {/* Status Comercial & Status Operacional (Item 4: invertida a posição) */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-[#EDF4E9]">
            <div className="md:col-span-6 space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-[#22301E]">Status Comercial</Label>
                <Link
                  to="/status-comercial"
                  target="_blank"
                  className="text-[10px] text-[#3F6B37] hover:underline"
                >
                  Gerenciar status
                </Link>
              </div>
              {(() => {
                const s = getCommercialStatusStyle(commercialStatus)
                return (
                  <Select
                    value={commercialStatus}
                    onValueChange={(val) => {
                      setCommercialStatus(val)
                      if (
                        val.toLowerCase().includes('finaliz') ||
                        val.toLowerCase().includes('conclu')
                      ) {
                        setNotificationOrderRecord({
                          ...(orderRecord || ({} as any)),
                          number: officialNumber,
                          order_seq: orderSeq,
                          order_year: orderYear,
                          client: clientId,
                          status: 'pronta',
                          commercial_status: val,
                          service_type: serviceType,
                          execution_deadline: executionDeadline,
                          total: totalAmount,
                          items,
                          notes,
                          expand: { client: selectedClient },
                        } as any)
                        setFinishNotificationModalOpen(true)
                      }
                    }}
                  >
                    <SelectTrigger
                      className="h-11 rounded-xl border text-xs font-bold shadow-xs transition-colors"
                      style={{
                        backgroundColor: s.bg,
                        borderColor: s.border,
                        color: s.text,
                      }}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#DCE8D6]">
                      {commercialStatusesList.map((cs) => (
                        <SelectItem key={cs.id} value={cs.name} className="text-xs">
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full inline-block"
                              style={{ backgroundColor: cs.color || '#5B8C51' }}
                            />
                            {cs.name}
                          </span>
                        </SelectItem>
                      ))}
                      {commercialStatusesList.length === 0 && (
                        <SelectItem value="Em Produção">Em Produção</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                )
              })()}
            </div>

            <div className="md:col-span-6 space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">
                Status Operacional da OS *
              </Label>
              {(() => {
                const operationalClasses: Record<string, string> = {
                  aberta: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
                  'em producao': 'bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]',
                  pronta: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]',
                  entregue: 'bg-[#E8F5E9] text-[#1B5E20] border-[#A5D6A7]',
                  cancelada: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
                }
                const currentOpClass =
                  operationalClasses[status] || 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]'

                return (
                  <Select
                    value={status}
                    onValueChange={(v: any) => {
                      setStatus(v)
                      if (v === 'pronta' || v === 'entregue') {
                        // Prepara modal de notificação de conclusão
                        setNotificationOrderRecord({
                          ...(orderRecord || ({} as any)),
                          number: officialNumber,
                          order_seq: orderSeq,
                          order_year: orderYear,
                          client: clientId,
                          status: v,
                          commercial_status: commercialStatus,
                          service_type: serviceType,
                          execution_deadline: executionDeadline,
                          total: totalAmount,
                          items,
                          notes,
                          expand: { client: selectedClient },
                        } as any)
                        setFinishNotificationModalOpen(true)
                      }
                    }}
                  >
                    <SelectTrigger
                      className={`h-11 rounded-xl border text-xs font-bold shadow-xs ${currentOpClass}`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#DCE8D6]">
                      <SelectItem value="aberta">Aberta</SelectItem>
                      <SelectItem value="em producao">Em Produção</SelectItem>
                      <SelectItem value="pronta">✓ Pronta / Finalizada (Peças Prontas)</SelectItem>
                      <SelectItem value="entregue">✓ Entregue ao Cliente</SelectItem>
                      <SelectItem value="cancelada">Cancelada</SelectItem>
                    </SelectContent>
                  </Select>
                )
              })()}
              <p className="text-[10px] text-[#6E7A68]">
                Ao marcar como Pronta / Entregue, o sistema oferece notificação automática via
                WhatsApp ou E-mail.
              </p>
            </div>
          </div>
        </div>
        {/* CARD 2: RESPONSABILIDADE & DOCUMENTOS FISCAIS */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
          <div className="border-b border-[#EDF4E9] pb-3">
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              2. Responsabilidade & Documentos Fiscais
            </h2>
            <p className="text-xs text-[#6E7A68]">
              Responsável pelo pedido, número da ordem de compra e dados da NF-e
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="order_resp" className="text-xs font-semibold text-[#22301E]">
                Responsável pelo Pedido
              </Label>
              <Input
                id="order_resp"
                type="text"
                placeholder="Nome do operador ou comprador..."
                value={orderResponsible}
                onChange={(e) => setOrderResponsible(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="order_po" className="text-xs font-semibold text-[#22301E]">
                Ordem de Compra (PO)
              </Label>
              <Input
                id="order_po"
                type="text"
                placeholder="0000/0000"
                value={purchaseOrderNumber}
                onChange={(e) => setPurchaseOrderNumber(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs font-mono"
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="order_nf" className="text-xs font-semibold text-[#22301E]">
                Número NF
              </Label>
              <Input
                id="order_nf"
                type="text"
                placeholder="0000"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs font-mono"
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">Tipo de NF</Label>
              <Select value={invoiceType} onValueChange={setInvoiceType}>
                <SelectTrigger className="h-11 rounded-xl border-[#DCE8D6] bg-white text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6]">
                  {INVOICE_TYPES.map((t) => (
                    <SelectItem key={t} value={t} className="text-xs">
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Campo de Frete CIF / FOB / TERCEIRIZADO com descrições e detalhes */}
          <div className="pt-2 border-t border-[#EDF4E9] space-y-3">
            <Label className="text-xs font-semibold text-[#22301E] block">
              Condição de Frete (Transporte) *
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label
                className={`relative flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                  frete === 'FOB'
                    ? 'border-[#5B8C51] bg-[#F4F8F2] shadow-xs'
                    : 'border-[#DCE8D6] bg-white hover:bg-[#FAFCF9]'
                }`}
              >
                <input
                  type="radio"
                  name="order_frete"
                  value="FOB"
                  checked={frete === 'FOB'}
                  onChange={() => setFrete('FOB')}
                  className="mt-1 h-4 w-4 text-[#5B8C51] focus:ring-[#5B8C51] border-[#DCE8D6]"
                />
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-[#22301E] flex items-center gap-1.5">
                    FOB
                    <span className="text-[11px] font-semibold text-[#5B8C51] bg-[#E8F5E9] px-2 py-0.5 rounded-full">
                      Padrão
                    </span>
                  </span>
                  <p className="text-xs text-[#556350]">
                    Transporte por conta do contratante (cliente)
                  </p>
                </div>
              </label>

              <label
                className={`relative flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                  frete === 'CIF'
                    ? 'border-[#5B8C51] bg-[#F4F8F2] shadow-xs'
                    : 'border-[#DCE8D6] bg-white hover:bg-[#FAFCF9]'
                }`}
              >
                <input
                  type="radio"
                  name="order_frete"
                  value="CIF"
                  checked={frete === 'CIF'}
                  onChange={() => setFrete('CIF')}
                  className="mt-1 h-4 w-4 text-[#5B8C51] focus:ring-[#5B8C51] border-[#DCE8D6]"
                />
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-[#22301E]">CIF</span>
                  <p className="text-xs text-[#556350]">Transporte por conta da contratada</p>
                </div>
              </label>

              <label
                className={`relative flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                  frete === 'TERCEIRIZADO'
                    ? 'border-[#5B8C51] bg-[#F4F8F2] shadow-xs'
                    : 'border-[#DCE8D6] bg-white hover:bg-[#FAFCF9]'
                }`}
              >
                <input
                  type="radio"
                  name="order_frete"
                  value="TERCEIRIZADO"
                  checked={frete === 'TERCEIRIZADO'}
                  onChange={() => setFrete('TERCEIRIZADO')}
                  className="mt-1 h-4 w-4 text-[#5B8C51] focus:ring-[#5B8C51] border-[#DCE8D6]"
                />
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-[#22301E]">TERCEIRIZADO</span>
                  <p className="text-xs text-[#556350]">
                    Transporte via parceiro / aplicativo terceirizado
                  </p>
                </div>
              </label>
            </div>

            {/* Detalhes do Frete Terceirizado quando selecionado */}
            {frete === 'TERCEIRIZADO' && (
              <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-3 animate-fade-in">
                <div className="flex flex-wrap items-center justify-between border-b border-[#E3EDE0] pb-2 gap-2">
                  <span className="text-xs font-bold text-[#22301E] uppercase tracking-wider">
                    Dados do Transporte Terceirizado
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setQuickTransportadoraModalOpen(true)}
                      className="h-7 px-2.5 rounded-lg border-[#5B8C51] text-[#3F6B37] hover:bg-[#EDF4E9] text-[11px] font-semibold flex items-center gap-1"
                      title="Cadastrar rapidamente uma transportadora/motorista e preencher os campos"
                    >
                      <Plus className="h-3 w-3" />
                      Cadastro Rápido
                    </Button>
                    <span className="text-[10px] text-[#6E7A68]">
                      Campos preenchidos sairão na impressão
                    </span>
                  </div>
                </div>

                {/* Sugestão / Seleção rápida de transportadora já cadastrada quando a modalidade for Transportadora ou O Próprio */}
                {transportadorasList.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#556350] bg-white/70 p-2 rounded-xl border border-[#E3EDE0]">
                    <span className="font-semibold text-[#22301E]">
                      Preencher com transportadora cadastrada:
                    </span>
                    <select
                      className="text-xs bg-white border border-[#DCE8D6] rounded-lg px-2 py-1 text-[#22301E] focus:outline-none focus:ring-1 focus:ring-[#5B8C51]"
                      defaultValue=""
                      onChange={(e) => {
                        const chosen = transportadorasList.find((t) => t.id === e.target.value)
                        if (chosen) {
                          setFreteTerceirizadoNome(chosen.nome)
                          setFreteTerceirizadoPlaca(chosen.placa)
                          setFreteTerceirizadoCpf(chosen.cpf)
                          if (chosen.telefone) {
                            setFreteTerceirizadoTelefone(chosen.telefone)
                          }
                          if (
                            freteTipoTerceirizado !== 'Transportadora' &&
                            freteTipoTerceirizado !== 'O Próprio'
                          ) {
                            setFreteTipoTerceirizado('Transportadora')
                          }
                          toast({
                            title: 'Transportadora aplicada',
                            description: `Dados de ${chosen.nome} preenchidos.`,
                          })
                        }
                        e.target.value = ''
                      }}
                    >
                      <option value="">Selecione uma transportadora para preencher...</option>
                      {transportadorasList.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nome} — Placa {t.placa} — CPF {t.cpf}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-semibold text-[#22301E]">Modalidade</Label>
                    <Select value={freteTipoTerceirizado} onValueChange={setFreteTipoTerceirizado}>
                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs">
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                        <SelectItem value="Transportadora" className="text-xs font-medium">
                          Transportadora
                        </SelectItem>
                        <SelectItem value="O Próprio" className="text-xs font-medium">
                          O Próprio
                        </SelectItem>
                        <SelectItem value="Lalamove" className="text-xs">
                          Lalamove
                        </SelectItem>
                        <SelectItem value="Uber carro" className="text-xs">
                          Uber carro
                        </SelectItem>
                        <SelectItem value="Uber moto" className="text-xs">
                          Uber moto
                        </SelectItem>
                        <SelectItem value="Outros" className="text-xs">
                          Outros
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-semibold text-[#22301E]">Transporte</Label>
                    <Input
                      type="text"
                      placeholder="Nome"
                      value={freteTerceirizadoNome}
                      onChange={(e) => setFreteTerceirizadoNome(e.target.value)}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-semibold text-[#22301E]">Placa do Veículo</Label>
                    <Input
                      type="text"
                      placeholder="ABC-1234 / ABC1D23"
                      value={freteTerceirizadoPlaca}
                      onChange={(e) =>
                        setFreteTerceirizadoPlaca(formatLicensePlate(e.target.value))
                      }
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono uppercase"
                      maxLength={8}
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-semibold text-[#22301E]">CPF do Motorista</Label>
                    <Input
                      type="text"
                      placeholder="000.000.000-00"
                      value={freteTerceirizadoCpf}
                      onChange={(e) => setFreteTerceirizadoCpf(formatCpf(e.target.value))}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono"
                      maxLength={14}
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-semibold text-[#22301E]">Telefone</Label>
                    <Input
                      type="text"
                      placeholder="(00) 00000-0000"
                      value={freteTerceirizadoTelefone}
                      onChange={(e) => setFreteTerceirizadoTelefone(formatPhone(e.target.value))}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono"
                      maxLength={15}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* SEÇÃO TRANSPORTE / FRETE & PEDIDO DE COLETA & ITENS DE VOLUME */}
            <TransporteVolumeSection
              numeroColeta={numeroColeta}
              onNumeroColetaChange={setNumeroColeta}
              dataPedidoColeta={dataPedidoColeta}
              onDataPedidoColetaChange={setDataPedidoColeta}
              nomeAtendente={nomeAtendente}
              onNomeAtendenteChange={setNomeAtendente}
              transporteId={transporteId}
              onTransporteIdChange={(newId, transp) => {
                setTransporteId(newId)
                if (transp) {
                  setTransporteNome(transp.nome)
                  if (frete === 'TERCEIRIZADO') {
                    setFreteTerceirizadoNome(transp.nome)
                    setFreteTerceirizadoPlaca(transp.placa || '')
                    setFreteTerceirizadoCpf(transp.cpf || '')
                    if (transp.telefone) setFreteTerceirizadoTelefone(transp.telefone)
                  }
                } else {
                  setTransporteNome('')
                }
              }}
              valorTransporte={valorTransporte}
              onValorTransporteChange={setValorTransporte}
              volumeItems={volumeItems}
              onVolumeItemsChange={setVolumeItems}
              transportadoras={transportadorasList}
              catalogItems={catalogItems}
              readOnly={effectiveReadOnly}
              onOpenQuickTransportadora={() => setQuickTransportadoraModalOpen(true)}
            />
          </div>
        </div>
        {/* CARD 3: ITENS E SERVIÇOS DISCRIMINADOS (OPERACIONAL E FÁBRICA) */}{' '}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
          <div className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between">
            <div>
              <h2
                onClick={() => {
                  if (id && id !== 'novo') {
                    navigate(`/ordens-servico/${id}?view=1`)
                  }
                }}
                className={`font-serif italic font-bold text-lg text-[#22301E] flex items-center gap-2 ${
                  id && id !== 'novo' ? 'cursor-pointer hover:text-[#3F6B37] hover:underline' : ''
                }`}
                title={
                  id && id !== 'novo'
                    ? 'Clique para visualizar a ficha completa da OS'
                    : 'Operacional e Fábrica'
                }
              >
                <span>Operacional e Fábrica</span>
                {id && id !== 'novo' && <Eye className="h-4 w-4 text-[#5B8C51] inline-block" />}
              </h2>
              <p className="text-xs text-[#6E7A68]">
                Detalhamento técnico de peças, corte, furação e dobras programadas
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowItemValues((prev) => !prev)}
                className={`h-9 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  showItemValues
                    ? 'border-[#8FB887] bg-[#EDF4E9] text-[#2E7D32] hover:bg-[#E2EEDD]'
                    : 'border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F4F8F2]'
                }`}
                title={
                  showItemValues
                    ? 'Ocultar valores na tabela da OS'
                    : 'Exibir valores na tabela da OS'
                }
              >
                {showItemValues ? (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span>Ocultar Valores</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Exibir Valores</span>
                  </>
                )}
              </Button>
              <Button
                type="button"
                onClick={handleAddItem}
                className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="h-4 w-4" />+ Inserir Item
              </Button>
            </div>
          </div>

          <div className="border border-[#DCE8D6] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[720px]">
                <thead>
                  <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#556350] font-semibold">
                    <th className="py-3.5 px-3 w-12 text-center">Item</th>
                    <th className="py-3.5 px-4">Descrição do Item / Serviço</th>
                    <th className="py-3.5 px-2.5 w-32 text-center">Código</th>
                    <th className="py-3.5 px-3 w-24 text-center">Quantidade</th>
                    {showItemValues && (
                      <>
                        <th className="py-3.5 px-3 w-32 text-right">Valor Unitário</th>
                        <th className="py-3.5 px-3 w-32 text-right">Subtotal</th>
                      </>
                    )}
                    <th className="py-3.5 px-3 w-12 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F5EE]">
                  {items.length === 0 ? (
                    <tr>
                      <td
                        colSpan={showItemValues ? 7 : 5}
                        className="py-8 text-center text-[#6E7A68]"
                      >
                        Nenhum item inserido na OS. Clique em "+ Inserir Item".
                      </td>
                    </tr>
                  ) : (
                    items.map((item, index) => {
                      const descServices = (item.description || '')
                        .split(';')
                        .map((s) => s.trim())
                        .filter(Boolean)
                      const extraService = (item as any).service_type
                        ? String((item as any).service_type).trim()
                        : ''
                      const itemServices = Array.from(
                        new Set([...(extraService ? [extraService] : []), ...descServices]),
                      ).filter(Boolean)

                      const comp = itemsCostComposition[index] || {
                        materialValue: 0,
                        serviceValues: {},
                        serviceQuantities: {},
                      }
                      const svcVals = comp.serviceValues || {}
                      const svcQtys = comp.serviceQuantities || {}
                      const itemSvcTotal = itemServices.reduce((acc, sName) => {
                        const unitVal = Number(svcVals[sName]) || 0
                        const qty = Number(svcQtys[sName]) > 0 ? Number(svcQtys[sName]) : 1
                        return acc + unitVal * qty
                      }, 0)
                      const itemUnitPrice = Number(item.unitPrice) || 0
                      const derivedItemMat = Math.max(
                        0,
                        Math.round((itemUnitPrice - itemSvcTotal) * 100) / 100,
                      )
                      const itemTotalCalculated = itemSvcTotal
                      const isItemExpanded = Boolean(expandedItems[index])

                      const ITEM_BADGE_PALETTES = [
                        {
                          bg: 'bg-[#E8F5E9] hover:bg-[#D6EED8]',
                          text: 'text-[#2E7D32]',
                          border: 'border-[#A5D6A7]',
                        },
                        {
                          bg: 'bg-[#EFF5FC] hover:bg-[#DCE9F9]',
                          text: 'text-[#1D4ED8]',
                          border: 'border-[#BFDBFE]',
                        },
                        {
                          bg: 'bg-[#FFFBEB] hover:bg-[#FEF3C7]',
                          text: 'text-[#B45309]',
                          border: 'border-[#FDE68A]',
                        },
                        {
                          bg: 'bg-[#FAF5FF] hover:bg-[#F3E8FF]',
                          text: 'text-[#7E22CE]',
                          border: 'border-[#E9D5FF]',
                        },
                        {
                          bg: 'bg-[#F0FDFA] hover:bg-[#CCFBF1]',
                          text: 'text-[#0F766E]',
                          border: 'border-[#99F6E4]',
                        },
                        {
                          bg: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]',
                          text: 'text-[#BE123C]',
                          border: 'border-[#FECDD3]',
                        },
                        {
                          bg: 'bg-[#F0FDF4] hover:bg-[#DCFCE7]',
                          text: 'text-[#15803D]',
                          border: 'border-[#BBF7D0]',
                        },
                        {
                          bg: 'bg-[#ECFEFF] hover:bg-[#CFFAFE]',
                          text: 'text-[#0E7490]',
                          border: 'border-[#A5F3FC]',
                        },
                      ]
                      const badgeStyle = ITEM_BADGE_PALETTES[index % ITEM_BADGE_PALETTES.length]

                      return (
                        <React.Fragment key={index}>
                          <tr className="hover:bg-[#FAFCF9] transition-colors align-top">
                            <td className="py-3 px-3 text-center font-mono font-bold text-xs text-[#556350]">
                              {formatZeroPad(index + 1, 2)}
                            </td>

                            <td className="py-3 px-4">
                              <div className="space-y-2">
                                <Input
                                  type="text"
                                  placeholder="Descrição da peça, corte, dobra ou serviço..."
                                  value={item.name}
                                  onChange={(e) => handleUpdateItem(index, 'name', e.target.value)}
                                  className="h-10 rounded-xl border-[#DCE8D6] text-xs bg-white font-medium"
                                />

                                {/* Resumo/tags dos tipos de serviço vinculados ao item */}
                                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                  <span className="text-[10px] font-semibold text-[#556350]">
                                    Serviços:
                                  </span>
                                  {itemServices.length === 0 ? (
                                    <span className="text-[11px] text-gray-400 italic">
                                      Nenhum tipo selecionado (clique no ícone de tag na coluna à
                                      direita)
                                    </span>
                                  ) : (
                                    itemServices.map((svcName) => (
                                      <span
                                        key={svcName}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EDF4E9] text-[#2E7D32] border border-[#C5DEC0] text-[11px] font-medium"
                                      >
                                        <Tag className="h-2.5 w-2.5 text-[#5B8C51]" />
                                        {svcName}
                                      </span>
                                    ))
                                  )}
                                </div>

                                {catalogItems.length > 0 && (
                                  <div className="flex items-center gap-1.5 text-[10px] text-[#6E7A68]">
                                    <span>ou vincular item do estoque:</span>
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
                                          {ci.name} ({ci.unit}) - {formatCurrencyBRL(ci.price)}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                )}
                              </div>
                            </td>

                            {/* Campo Código */}
                            <td className="py-3 px-2.5">
                              <Input
                                type="text"
                                maxLength={15}
                                placeholder="Ex: COD-01"
                                value={(item as any).code || ''}
                                onChange={(e) => handleUpdateItem(index, 'code', e.target.value)}
                                className="h-10 min-w-[130px] w-full max-w-[170px] mx-auto rounded-xl border-[#DCE8D6] text-xs bg-white font-mono text-center"
                                title="Código do produto ou serviço (máx. 15 caracteres)"
                              />
                            </td>

                            <td className="py-3 px-3">
                              <Input
                                type="number"
                                step="any"
                                min="0"
                                placeholder="0"
                                value={item.quantity}
                                onChange={(e) =>
                                  handleUpdateItem(index, 'quantity', e.target.value)
                                }
                                className="h-10 rounded-xl border-[#DCE8D6] text-xs text-center bg-white font-mono"
                              />
                            </td>

                            {showItemValues && (
                              <>
                                <td className="py-3 px-3 text-right">
                                  <Input
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="0,00"
                                    value={
                                      focusedUnitPriceIndex === index
                                        ? (rawUnitPriceInputs[index] ??
                                          (item.unitPrice ? String(item.unitPrice) : ''))
                                        : item.unitPrice
                                          ? formatCurrencyValue(item.unitPrice)
                                          : ''
                                    }
                                    onFocus={() => {
                                      setFocusedUnitPriceIndex(index)
                                      setRawUnitPriceInputs((prev) => ({
                                        ...prev,
                                        [index]:
                                          item.unitPrice !== undefined && item.unitPrice !== null
                                            ? String(item.unitPrice).replace('.', ',')
                                            : '',
                                      }))
                                    }}
                                    onChange={(e) => {
                                      const val = e.target.value
                                      setRawUnitPriceInputs((prev) => ({
                                        ...prev,
                                        [index]: val,
                                      }))
                                      const parsed = parseCurrencyInput(val)
                                      handleUpdateItem(index, 'unitPrice', parsed)
                                    }}
                                    onBlur={(e) => {
                                      setFocusedUnitPriceIndex(null)
                                      const parsed = parseCurrencyInput(e.target.value)
                                      handleUpdateItem(index, 'unitPrice', parsed)
                                      setRawUnitPriceInputs((prev) => {
                                        const copy = { ...prev }
                                        delete copy[index]
                                        return copy
                                      })
                                    }}
                                    className="h-10 rounded-xl border-[#DCE8D6] text-xs text-right bg-white font-mono"
                                  />
                                </td>

                                <td className="py-3 px-3 text-right font-bold text-[#22301E] font-mono whitespace-nowrap text-sm">
                                  {formatCurrencyBRL(item.subtotal)}
                                </td>
                              </>
                            )}

                            <td className="py-3 px-3 text-center">
                              <div className="flex flex-col items-center justify-between gap-1.5 h-full pt-1">
                                {/* Botão de excluir item */}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(index)}
                                  className="h-7 w-7 rounded-lg flex items-center justify-center text-[#C76A5A] hover:bg-[#FDF0EE] transition-colors"
                                  title="Remover linha"
                                >
                                  <X className="h-4 w-4" />
                                </button>

                                {/* Botão com ícone Copy para duplicar o item */}
                                <button
                                  type="button"
                                  onClick={() => handleDuplicateItem(index)}
                                  className="h-7 w-7 rounded-lg flex items-center justify-center text-[#3F6B37] hover:bg-[#EDF4E9] transition-colors border border-[#DCE8D6] shadow-2xs"
                                  title="Duplicar este item (cópia logo abaixo)"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>

                                {/* Popover de Tipo de Serviço: apenas ícone no canto abaixo de duplicar */}
                                <Popover>
                                  <PopoverTrigger asChild>
                                    <button
                                      type="button"
                                      className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors border shadow-2xs ${
                                        itemServices.length > 0
                                          ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#A5D6A7] hover:bg-[#D6EED8]'
                                          : 'bg-white text-[#5B8C51] border-[#DCE8D6] hover:bg-[#F4F8F2]'
                                      }`}
                                      title={`Tipo de Serviço (${itemServices.length} selecionado${itemServices.length === 1 ? '' : 's'})`}
                                    >
                                      <Tag className="h-3.5 w-3.5" />
                                    </button>
                                  </PopoverTrigger>
                                  <PopoverContent
                                    className="w-[min(96vw,780px)] p-3 rounded-2xl border-[#DCE8D6] shadow-xl max-h-96 overflow-y-auto overflow-x-auto z-50 bg-white"
                                    align="end"
                                  >
                                    <div className="px-2 py-1.5 border-b border-[#EDF4E9] mb-2 flex items-center justify-between gap-4">
                                      <span className="text-[11px] font-bold text-[#22301E] uppercase tracking-wider flex items-center gap-1.5">
                                        <Tag className="h-3.5 w-3.5 text-[#5B8C51]" />
                                        Tipos de Serviço (até 4 por linha)
                                      </span>
                                      <Link
                                        to="/tipos-producao"
                                        target="_blank"
                                        className="text-[10px] text-[#3F6B37] hover:underline"
                                      >
                                        Gerenciar
                                      </Link>
                                    </div>

                                    {/* Campo de pesquisa dentro do card com ícone de lupa */}
                                    <div className="mb-2.5 px-0.5">
                                      <div className="relative">
                                        <Search className="h-3.5 w-3.5 text-[#6E7A68] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <Input
                                          type="text"
                                          placeholder="Buscar tipo de serviço..."
                                          value={serviceTypeSearchTerms[index] || ''}
                                          onChange={(e) =>
                                            setServiceTypeSearchTerms((prev) => ({
                                              ...prev,
                                              [index]: e.target.value,
                                            }))
                                          }
                                          className="h-8 pl-8 pr-7 text-xs rounded-lg border-[#DCE8D6] bg-[#FCFDFC] focus:bg-white"
                                        />
                                        {serviceTypeSearchTerms[index] && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setServiceTypeSearchTerms((prev) => ({
                                                ...prev,
                                                [index]: '',
                                              }))
                                            }
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5"
                                          >
                                            <X className="h-3 w-3" />
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    {(() => {
                                      const term = (serviceTypeSearchTerms[index] || '')
                                        .trim()
                                        .toLowerCase()
                                      const filteredTypes = availableServiceTypeNames.filter(
                                        (s) => !term || s.toLowerCase().includes(term),
                                      )

                                      if (filteredTypes.length === 0) {
                                        return (
                                          <div className="py-6 px-3 text-center text-xs text-[#6E7A68] bg-[#F8FAF7] rounded-xl border border-dashed border-[#DCE8D6]">
                                            Nenhum serviço encontrado para "
                                            {serviceTypeSearchTerms[index]}".
                                          </div>
                                        )
                                      }

                                      return (
                                        <div className="min-w-[620px] grid grid-cols-4 gap-1.5">
                                          {filteredTypes.map((svcName) => {
                                            const descTypes = (item.description || '')
                                              .split(';')
                                              .map((s) => s.trim().toLowerCase())
                                              .filter(Boolean)
                                            const isChecked = descTypes.includes(
                                              svcName.trim().toLowerCase(),
                                            )
                                            return (
                                              <label
                                                key={svcName}
                                                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer text-xs transition-colors border select-none ${
                                                  isChecked
                                                    ? 'bg-[#E8F5E9] border-[#A5D6A7] text-[#2E7D32] font-semibold'
                                                    : 'bg-[#FCFDFC] border-[#E3EDE0] hover:bg-[#F4F8F2] text-[#22301E]'
                                                }`}
                                              >
                                                <Checkbox
                                                  checked={isChecked}
                                                  onCheckedChange={() =>
                                                    handleToggleItemServiceType(index, svcName)
                                                  }
                                                  className="data-[state=checked]:bg-[#5B8C51] data-[state=checked]:border-[#5B8C51] shrink-0"
                                                />
                                                <span
                                                  className="truncate text-[11px] whitespace-nowrap"
                                                  title={svcName}
                                                >
                                                  {svcName}
                                                </span>
                                              </label>
                                            )
                                          })}
                                        </div>
                                      )
                                    })()}
                                  </PopoverContent>
                                </Popover>
                              </div>
                            </td>
                          </tr>

                          {/* LINHA DE COMPOSIÇÃO DE VALORES SEMPRE VISÍVEL (não ocultada pelo toggle global showItemValues) */}
                          <tr className="bg-[#FAFDF9]/70">
                            <td
                              colSpan={showItemValues ? 7 : 5}
                              className="p-2 sm:p-3 border-b border-[#DCE8D6]"
                            >
                              <div className="rounded-xl border border-[#DCE8D6] bg-white p-3 space-y-2 transition-colors hover:border-[#8FB887] shadow-2xs">
                                {/* Cabeçalho do agrupamento: 1ª linha sempre visível (item + descrição) */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-2 border-b border-[#EDF4E9]">
                                  <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <button
                                      type="button"
                                      onClick={() => toggleItemExpansion(index)}
                                      className={`font-mono font-bold text-[11px] ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border} border px-2.5 py-0.5 rounded-md shrink-0 shadow-2xs inline-flex items-center gap-1 cursor-pointer transition-colors`}
                                      title={
                                        isItemExpanded
                                          ? 'Recolher composição'
                                          : 'Expandir composição'
                                      }
                                    >
                                      <span>Item {formatZeroPad(index + 1, 2)}</span>
                                      <span className="text-[9px]">
                                        {isItemExpanded ? '▲' : '▼'}
                                      </span>
                                    </button>{' '}
                                    <span
                                      className="font-bold text-xs text-[#1E293B] truncate"
                                      title={item.name || 'Sem nome'}
                                    >
                                      {item.name || (
                                        <span className="italic text-gray-400 font-normal">
                                          Item sem nome definido
                                        </span>
                                      )}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 text-xs shrink-0 font-mono">
                                    {/* Total geral da composição deste item na linha do cabeçalho (visível quando expandido) */}
                                    {isItemExpanded && (
                                      <div className="inline-flex items-center gap-1 text-[11px] bg-[#F4F8F2] px-2.5 py-1 rounded-lg border border-[#DCE8D6] text-[#22301E]">
                                        <span>Serviços</span>
                                        <strong className="font-bold text-[#1E293B]">
                                          {formatCurrencyBRL(itemSvcTotal)}
                                        </strong>
                                        <span className="text-[#64748B]">
                                          (Material automático {formatCurrencyBRL(derivedItemMat)})
                                        </span>
                                        <span className="text-[#64748B]">=</span>
                                        <span className="font-semibold text-[#22301E]">
                                          Total Unit.
                                        </span>
                                        <strong className="font-extrabold text-[#2E7D32]">
                                          {formatCurrencyBRL(itemSvcTotal + derivedItemMat)}
                                        </strong>
                                      </div>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => toggleItemExpansion(index)}
                                      className="text-[11px] font-semibold text-[#3F6B37] hover:underline cursor-pointer"
                                    >
                                      {isItemExpanded ? 'Ocultar Valores' : 'Exibir Valores'}
                                    </button>
                                    <span className="text-[10px] text-[#64748B]">
                                      Valor Unitário:
                                    </span>
                                    <span className="font-bold text-[#0F172A] bg-[#F1F5F9] px-2 py-0.5 rounded border border-[#E2E8F0]">
                                      {formatCurrencyBRL(itemUnitPrice)}
                                    </span>
                                  </div>
                                </div>

                                {/* Bloco MATERIAL do Item (derivado automático: unitPrice - Σ(serviço * quantidade), somente leitura) */}
                                {isItemExpanded && (
                                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-2 rounded-lg bg-[#F8FAF7] border border-[#DCE8D6]">
                                    <div className="flex items-center gap-2">
                                      <span className="w-2 h-2 rounded-full bg-[#64748B] shrink-0" />
                                      <span className="font-bold text-[11px] uppercase tracking-wide text-[#334155]">
                                        MATERIAL
                                      </span>
                                      <span className="text-[10px] text-[#64748B]">
                                        (Matéria-prima automática: valor unitário − serviços; 0,00
                                        se serviços ≥ unitário)
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 sm:w-56 justify-end">
                                      <span className="text-xs font-semibold text-[#64748B]">
                                        R$
                                      </span>
                                      <div
                                        className="h-8 px-3 rounded-lg border border-[#DCE8D6] text-xs font-mono font-bold text-right bg-[#EDF4E9]/50 text-[#1E293B] flex items-center justify-end min-w-[130px] cursor-not-allowed select-none"
                                        title="Campo de cálculo automático: valor unitário menos a soma de todos os serviços"
                                      >
                                        {derivedItemMat.toLocaleString('pt-BR', {
                                          minimumFractionDigits: 2,
                                          maximumFractionDigits: 2,
                                        })}
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* Lista de Serviços do Item com Quantidade e Valor Unitário */}
                                {isItemExpanded && (
                                  <div className="space-y-1.5 pl-1 sm:pl-2">
                                    {itemServices.length === 0 ? (
                                      <div className="py-1.5 px-2.5 rounded-lg bg-white border border-dashed border-[#CBD5E1] text-[11px] text-[#64748B]">
                                        Nenhum tipo de serviço associado a este item. Clique no
                                        ícone de tag na linha acima para vincular serviços.
                                      </div>
                                    ) : (
                                      itemServices.map((svcName) => {
                                        const curVal = Number(comp.serviceValues?.[svcName]) || 0
                                        const curQty =
                                          Number(comp.serviceQuantities?.[svcName]) > 0
                                            ? Number(comp.serviceQuantities?.[svcName])
                                            : 1

                                        return (
                                          <div
                                            key={svcName}
                                            className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-1.5 px-2.5 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] transition-colors"
                                          >
                                            <div className="flex items-center gap-2 min-w-0">
                                              <span className="w-1.5 h-1.5 rounded-full bg-[#64748B] shrink-0" />
                                              <span
                                                className="font-semibold text-xs text-[#334155] truncate"
                                                title={svcName}
                                              >
                                                {svcName}
                                              </span>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                              {/* Quantidade do serviço (padrão 1, editável) */}
                                              <div className="flex items-center gap-1">
                                                <span className="text-[10px] font-semibold text-[#64748B]">
                                                  Qtd:
                                                </span>
                                                <Input
                                                  type="number"
                                                  min="1"
                                                  step="1"
                                                  value={curQty}
                                                  onChange={(e) => {
                                                    const q = parseInt(e.target.value, 10)
                                                    handleUpdateItemServiceQuantity(
                                                      index,
                                                      svcName,
                                                      isNaN(q) ? 1 : Math.max(1, q),
                                                    )
                                                  }}
                                                  className="h-8 w-16 rounded-lg border-[#CBD5E1] text-xs font-mono font-semibold text-center bg-white focus:bg-white text-[#1E293B]"
                                                  title="Quantidade de repetições deste serviço no item (padrão 1)"
                                                />
                                              </div>

                                              {/* Valor unitário do serviço */}
                                              <div className="flex items-center gap-1">
                                                <span className="text-[10px] font-semibold text-[#64748B]">
                                                  Valor:
                                                </span>
                                                <div className="flex items-center gap-1 sm:w-36">
                                                  <span className="text-xs font-semibold text-[#64748B]">
                                                    R$
                                                  </span>
                                                  <Input
                                                    type="text"
                                                    inputMode="decimal"
                                                    placeholder="0,00"
                                                    defaultValue={formatCurrencyValue(curVal)}
                                                    key={`svc-${index}-${svcName}`}
                                                    onBlur={(e) => {
                                                      const val = parseCurrencyInput(e.target.value)
                                                      handleUpdateItemService(index, svcName, val)
                                                      e.target.value = formatCurrencyValue(val)
                                                    }}
                                                    className="h-8 rounded-lg border-[#CBD5E1] text-xs font-mono font-semibold text-right bg-white focus:bg-white text-[#1E293B]"
                                                  />
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        )
                                      })
                                    )}
                                  </div>
                                )}

                                {/* Bloco TOTAL DO SERVIÇO (exibindo somatório dos serviços e material automático) */}
                                {isItemExpanded && (
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 p-2 rounded-lg bg-[#F8FAF7] border border-[#DCE8D6] text-xs">
                                    <div className="flex items-center gap-2 text-[11px] text-[#475569]">
                                      <span>
                                        Item {formatZeroPad(index + 1, 2)} — Serviços:{' '}
                                        <strong className="text-[#1E293B]">
                                          {formatCurrencyBRL(itemSvcTotal)}
                                        </strong>
                                        {derivedItemMat > 0 && (
                                          <span className="text-[#64748B]">
                                            {' '}
                                            (Material automático:{' '}
                                            <strong className="text-[#475569]">
                                              {formatCurrencyBRL(derivedItemMat)}
                                            </strong>
                                            )
                                          </span>
                                        )}
                                      </span>
                                    </div>
                                    <div className="font-mono font-extrabold text-xs text-[#0F172A]">
                                      Total do Serviço:{' '}
                                      <span className="font-black text-[#0F172A] text-sm">
                                        {formatCurrencyBRL(itemTotalCalculated)}
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        </React.Fragment>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        {/* CARD 4: CONDIÇÃO DE PAGAMENTO & DESMEMBRAMENTO */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
          <div className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between">
            <div>
              <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                4. Condições de Pagamento & Faturamento
              </h2>
              <p className="text-xs text-[#6E7A68]">
                Selecione as opções cadastradas no módulo de Formas de Pagamento
              </p>
            </div>
            <Link
              to="/formas-pagamento"
              target="_blank"
              className="text-xs font-semibold text-[#3F6B37] hover:underline"
            >
              + Gerenciar Formas de Pagamento
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6 space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">
                Condição de Pagamento * (cadastrada no menu lateral)
              </Label>
              <Select value={paymentTerm} onValueChange={setPaymentTerm}>
                <SelectTrigger className="h-11 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold text-[#22301E]">
                  <SelectValue placeholder="Selecione a forma de pagamento..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6]">
                  {paymentMethodsList.map((pm) => (
                    <SelectItem key={pm.id} value={pm.name} className="text-xs">
                      {pm.name}{' '}
                      {pm.installments && pm.installments > 1 ? `(${pm.installments}x)` : ''}
                    </SelectItem>
                  ))}
                  {paymentMethodsList.length === 0 && (
                    <SelectItem value="À vista">À vista (1x)</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-6 space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">
                Valor Total da Ordem de Serviço
              </Label>
              <div className="h-11 px-4 rounded-xl bg-[#F4F8F2] border border-[#DCE8D6] flex items-center justify-between shadow-inner">
                <span className="text-xs text-[#6E7A68] font-medium">Total Calculado</span>
                <span className="font-bold text-lg text-[#2E7D32] font-mono">
                  {formatCurrencyBRL(totalAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Desdobramento de Parcelas: só ocorre após ser preenchida a condição de pagamento */}
          {paymentTerm && paymentTerm.trim() ? (
            <div className="pt-2">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-[#22301E] uppercase tracking-wider">
                  Desmembramento das Parcelas
                </h3>
                <span className="text-[11px] text-[#6E7A68]">
                  {paymentDaysInfo.isCash || paymentDaysInfo.count <= 1
                    ? 'Pagamento integral / à vista'
                    : `Parcelado em ${paymentDaysInfo.count}x`}
                </span>
              </div>
              <div className="border border-[#DCE8D6] rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                      <th className="py-2.5 px-4 font-semibold">Parcela</th>
                      <th className="py-2.5 px-4 font-semibold">Vencimento</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Valor</th>
                      <th className="py-2.5 px-4 font-semibold text-center">Status</th>
                      <th className="py-2.5 px-4 font-semibold text-left">Recibo</th>
                      <th className="py-2.5 px-4 font-semibold text-center">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F5EE]">
                    {installments.map((inst, idx) => {
                      const isParcelado = !paymentDaysInfo.isCash && paymentDaysInfo.count > 1
                      const receiptVal = isParcelado ? inst.amount : totalAmount
                      const receiptLabel = isParcelado
                        ? `Recibo da Parcela (${formatCurrencyBRL(receiptVal)})`
                        : `Recibo Total (${formatCurrencyBRL(receiptVal)})`

                      return (
                        <tr key={idx} className="hover:bg-[#FAFCF9]">
                          <td className="py-2.5 px-4 font-semibold text-[#22301E] font-mono">
                            {inst.label}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[#6E7A68]">
                            {inst.dueDate ? formatDate2Digits(inst.dueDate) : 'À vista'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-[#22301E]">
                            {formatCurrencyBRL(inst.amount)}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                inst.status === 'Baixado'
                                  ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7]'
                                  : 'bg-[#FFF8E6] text-[#A66C06] border border-[#FCE19D]'
                              }`}
                            >
                              {inst.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-4">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-medium font-mono ${
                                inst.status === 'Baixado'
                                  ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7]'
                                  : 'bg-[#F4F7F2] text-[#556350] border border-[#DCE8D6]'
                              }`}
                            >
                              {receiptLabel}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleInstallmentStatus(idx)}
                              className="h-7 px-2.5 text-[10px] rounded-lg font-semibold text-[#3F6B37] hover:bg-[#EDF4E9]"
                            >
                              {inst.status === 'Baixado' ? 'Reabrir' : 'Dar Baixa'}
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-dashed border-[#DCE8D6] text-center">
              <p className="text-xs text-[#6E7A68]">
                Selecione a <strong>Condição de Pagamento</strong> acima para gerar o desmembramento
                automático das parcelas e cálculo de recibos.
              </p>
            </div>
          )}
        </div>
        {/* CARD 5: ANEXOS EM 3 BLOCOS COM BOTÃO (+) (Respeita canViewFiles / canDeleteFiles) */}
        {canViewFiles && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
            <div className="border-b border-[#EDF4E9] pb-3">
              <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                5. Documentos e Arquivos Anexados
              </h2>
              <p className="text-xs text-[#6E7A68]">
                Três blocos independentes para desenhos industriais, pedidos e outros arquivos
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Bloco 1: Desenhos */}
              <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-[#E3EDE0]">
                    <h3 className="font-bold text-xs text-[#22301E]">
                      Anexar desenhos (DWG/DXF/PDF)
                    </h3>
                    <span className="text-[10px] font-mono font-bold bg-[#EDF4E9] text-[#3F6B37] px-2 py-0.5 rounded">
                      {drawingsAttachments.length}
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-3 min-h-[90px]">
                    {drawingsAttachments.length === 0 ? (
                      <p className="text-[11px] text-[#6E7A68] italic py-2">
                        Nenhum projeto ou desenho técnico anexado.
                      </p>
                    ) : (
                      drawingsAttachments.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#DCE8D6] text-xs"
                        >
                          <div className="flex items-center gap-1.5 truncate min-w-0">
                            <FileText className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                            <span className="truncate font-mono text-[11px]">{att.name}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => downloadOrderAttachment(att)}
                              className="text-[#3F6B37] hover:text-[#2E5028] hover:bg-[#EDF4E9] p-1 rounded-md transition-colors"
                              title="Baixar anexo"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            {canDeleteFiles && (
                              <button
                                type="button"
                                onClick={() => handleRemoveAttachment('drawings', att.id)}
                                className="text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md transition-colors"
                                title="Remover anexo"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <input
                    ref={drawingsInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => handleUploadGroup('drawings', e)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => drawingsInputRef.current?.click()}
                    className="w-full h-9 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />+ Anexar Desenhos
                  </Button>
                </div>
              </div>

              {/* Bloco 2: Pedido de compra e nota */}
              <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-[#E3EDE0]">
                    <h3 className="font-bold text-xs text-[#22301E]">
                      Anexar Pedido de Compra e Nota
                    </h3>
                    <span className="text-[10px] font-mono font-bold bg-[#EDF4E9] text-[#3F6B37] px-2 py-0.5 rounded">
                      {fiscalAttachments.length}
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-3 min-h-[90px]">
                    {fiscalAttachments.length === 0 ? (
                      <p className="text-[11px] text-[#6E7A68] italic py-2">
                        Nenhum pedido de compra ou NF anexada.
                      </p>
                    ) : (
                      fiscalAttachments.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#DCE8D6] text-xs"
                        >
                          <div className="flex items-center gap-1.5 truncate min-w-0">
                            <FileText className="h-3.5 w-3.5 text-[#245D9E] shrink-0" />
                            <span className="truncate font-mono text-[11px]">{att.name}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => downloadOrderAttachment(att)}
                              className="text-[#3F6B37] hover:text-[#2E5028] hover:bg-[#EDF4E9] p-1 rounded-md transition-colors"
                              title="Baixar anexo"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            {canDeleteFiles && (
                              <button
                                type="button"
                                onClick={() => handleRemoveAttachment('fiscal_orders', att.id)}
                                className="text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md transition-colors"
                                title="Remover anexo"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <input
                    ref={fiscalInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => handleUploadGroup('fiscal_orders', e)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fiscalInputRef.current?.click()}
                    className="w-full h-9 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />+ Anexar Pedido e Nota
                  </Button>
                </div>
              </div>

              {/* Bloco 3: Outros */}
              <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-[#E3EDE0]">
                    <h3 className="font-bold text-xs text-[#22301E]">Anexar Outros</h3>
                    <span className="text-[10px] font-mono font-bold bg-[#EDF4E9] text-[#3F6B37] px-2 py-0.5 rounded">
                      {otherAttachments.length}
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-3 min-h-[90px]">
                    {otherAttachments.length === 0 ? (
                      <p className="text-[11px] text-[#6E7A68] italic py-2">
                        Nenhum outro documento inserido.
                      </p>
                    ) : (
                      otherAttachments.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#DCE8D6] text-xs"
                        >
                          <div className="flex items-center gap-1.5 truncate min-w-0">
                            <FileText className="h-3.5 w-3.5 text-[#6E7A68] shrink-0" />
                            <span className="truncate font-mono text-[11px]">{att.name}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => downloadOrderAttachment(att)}
                              className="text-[#3F6B37] hover:text-[#2E5028] hover:bg-[#EDF4E9] p-1 rounded-md transition-colors"
                              title="Baixar anexo"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            {canDeleteFiles && (
                              <button
                                type="button"
                                onClick={() => handleRemoveAttachment('others', att.id)}
                                className="text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md transition-colors"
                                title="Remover anexo"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <input
                    ref={othersInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => handleUploadGroup('others', e)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => othersInputRef.current?.click()}
                    className="w-full h-9 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />+ Anexar Outros
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
        {/* CARD 6: OBSERVAÇÕES TÉCNICAS E DE PRODUÇÃO */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
          <div className="border-b border-[#EDF4E9] pb-3">
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              6. Observações Técnicas & Produção
            </h2>
            <p className="text-xs text-[#6E7A68]">
              Instruções de corte, dobra, acabamento e inspeção fabril
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="order_notes" className="text-xs font-semibold text-[#22301E]">
              Observações da Ordem de Serviço
            </Label>
            <Textarea
              id="order_notes"
              rows={3}
              placeholder="Especificações das ferramentas, tolerâncias, acabamento, frete..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-xl border-[#DCE8D6] text-xs"
            />
          </div>
        </div>
        {/* BARRA FIXA / RODAPÉ DE AÇÃO COM DELETAR NO RODAPÉ */}
        <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/ordens-servico')}
              className="rounded-xl border-[#DCE8D6] text-xs"
            >
              Voltar para a Lista
            </Button>

            {/* Botão Cancelar OS (visível somente se canCancel e OS não estiver cancelada) */}
            {isEditing && canCancel && !isCancelled && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCancelReason('')
                  setCancelModalOpen(true)
                }}
                className="rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1.5"
                title="Cancelar Ordem de Serviço"
              >
                <Ban className="h-3.5 w-3.5 text-[#C76A5A]" />
                Cancelar OS
              </Button>
            )}

            {/* Botão Deletar OS (oculto se cancelada ou sem permissão) */}
            {!isCancelled && canDelete && isEditing && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteModalOpen(true)}
                className="rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Deletar OS
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLabelModalOpen(true)}
              className="rounded-xl border-[#8FB887] text-[#2D5A27] bg-[#FAFDF9] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
              title="Imprimir etiqueta desta Ordem de Serviço diretamente"
            >
              <Tag className="h-3.5 w-3.5 text-[#5B8C51]" />
              Imprimir Etiqueta
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => handlePrint(false)}
              className="rounded-xl border-[#DCE8D6] text-xs font-semibold flex items-center gap-1.5"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir c/ valor
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => handlePrint(true)}
              className="rounded-xl border-[#DCE8D6] text-xs font-semibold flex items-center gap-1.5"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir s/ valor
            </Button>

            {!isCancelled && (
              <Button
                type="submit"
                disabled={saving}
                className="h-10 px-6 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Salvar Ordem de Serviço
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
          </form>
        </TabsContent>

        {/* ABA 2: HISTÓRICO DE ALTERAÇÕES DA ORDEM DE SERVIÇO */}
        <TabsContent value="historico" className="space-y-6 mt-0">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
            <div className="border-b border-[#EDF4E9] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-serif italic font-bold text-lg text-[#22301E] flex items-center gap-2">
                  <HistoryIcon className="h-5 w-5 text-[#5B8C51]" />
                  Histórico de Movimentação da Ordem de Serviço
                </h2>
                <p className="text-xs text-[#6E7A68]">
                  Registro cronológico de criação e alterações realizadas na OS (mais recente
                  primeiro)
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => loadHistory(id)}
                disabled={loadingHistory || !id}
                className="rounded-xl border-[#DCE8D6] text-xs font-semibold text-[#3F6B37] hover:bg-[#EDF4E9] flex items-center gap-1.5 self-start sm:self-auto"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#5B8C51] ${loadingHistory ? 'animate-spin' : ''}`}
                />
                Atualizar Histórico
              </Button>
            </div>

            {!id || id === 'nova' || id === 'novo' ? (
              <div className="py-12 text-center text-[#6E7A68]">
                <Clock className="h-10 w-10 text-[#8FB887] mx-auto mb-2 opacity-60" />
                <p className="text-sm font-semibold uppercase">Ordem de Serviço ainda não salva</p>
                <p className="text-xs text-[#6E7A68] mt-1">
                  O histórico de movimentação será gravado automaticamente assim que a OS for criada.
                </p>
              </div>
            ) : loadingHistory ? (
              <div className="py-12 text-center text-[#6E7A68]">
                <Loader2 className="h-8 w-8 animate-spin rounded-full text-[#5B8C51] mx-auto mb-2" />
                <p className="text-xs font-semibold uppercase">Carregando histórico...</p>
              </div>
            ) : orderHistoryList.length === 0 ? (
              <div className="py-12 text-center text-[#6E7A68]">
                <HistoryIcon className="h-10 w-10 text-[#8FB887] mx-auto mb-2 opacity-60" />
                <p className="text-sm font-semibold uppercase">
                  Nenhum registro de histórico encontrado
                </p>
                <p className="text-xs text-[#6E7A68] mt-1">
                  As próximas alterações gravadas nesta OS serão listadas aqui automaticamente.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {orderHistoryList.map((hist, index) => {
                  const dataFormatada = hist.created
                    ? new Date(hist.created).toLocaleString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '---'

                  const isCriacao = (hist.acao || '').toUpperCase().includes('CRIAÇÃO')

                  return (
                    <div
                      key={hist.id || index}
                      className="p-4 sm:p-5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-3 hover:border-[#B7D5AE] transition-all"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#E3EDE0] pb-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              isCriacao
                                ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7]'
                                : 'bg-[#E3F2FD] text-[#1565C0] border border-[#90CAF9]'
                            }`}
                          >
                            {hist.acao ? hist.acao.toUpperCase() : 'ALTERAÇÃO'}
                          </span>
                          <span className="text-xs font-bold text-[#22301E] uppercase">
                            {hist.usuario ? hist.usuario.toUpperCase() : 'SISTEMA'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-[#6E7A68] font-mono">
                          <Clock className="h-3.5 w-3.5 text-[#5B8C51]" />
                          <span>{dataFormatada}</span>
                        </div>
                      </div>

                      {hist.detalhe ? (
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68] block">
                            ALTERAÇÕES REALIZADAS:
                          </span>
                          <div className="space-y-1">
                            {hist.detalhe.split(';').map((linha, lIdx) => {
                              const trimmed = linha.trim()
                              if (!trimmed) return null
                              const hasArrow = trimmed.includes('→')
                              return (
                                <div
                                  key={lIdx}
                                  className="text-xs font-mono text-[#22301E] uppercase bg-white px-3 py-1.5 rounded-xl border border-[#DCE8D6] flex items-center gap-2"
                                >
                                  {hasArrow ? (
                                    <ArrowRightLeft className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                                  ) : (
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#5B8C51] shrink-0" />
                                  )}
                                  <span className="break-words">{trimmed}</span>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs font-mono text-[#6E7A68] italic uppercase">
                          SEM DETALHAMENTO DE CAMPOS.
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* DIÁLOGO: ESCOLHA NOVO CLIENTE (RÁPIDO OU COMPLETO) */}
      <NewClientChoiceDialog
        open={clientChoiceDialogOpen}
        onOpenChange={setClientChoiceDialogOpen}
        onChooseQuick={() => setQuickClientModalOpen(true)}
        onChooseFull={() => window.open('/clientes/novo', '_blank')}
      />

      {/* MODAL: NOVO CLIENTE RÁPIDO */}
      <QuickClientModal
        open={quickClientModalOpen}
        onOpenChange={setQuickClientModalOpen}
        defaultBillingReleased={true}
        sourceLabel="ordem de serviço"
        onClientCreated={(newClient) => {
          setClients((prev) => {
            const exists = prev.some((c) => c.id === newClient.id)
            if (exists) return prev.map((c) => (c.id === newClient.id ? newClient : c))
            return [newClient, ...prev]
          })
          setClientId(newClient.id)
        }}
      />

      {/* MODAL: CADASTRO RÁPIDO DE TRANSPORTADORA */}
      <QuickTransportadoraModal
        open={quickTransportadoraModalOpen}
        onOpenChange={setQuickTransportadoraModalOpen}
        defaultName={freteTerceirizadoNome}
        onCreated={(newTransp) => {
          setTransportadorasList((prev) => {
            const exists = prev.some((t) => t.id === newTransp.id)
            if (exists) return prev.map((t) => (t.id === newTransp.id ? newTransp : t))
            return [newTransp, ...prev]
          })
          setFreteTerceirizadoNome(newTransp.nome)
          setFreteTerceirizadoPlaca(newTransp.placa)
          setFreteTerceirizadoCpf(newTransp.cpf)
          if (newTransp.telefone) {
            setFreteTerceirizadoTelefone(newTransp.telefone)
          }
          if (freteTipoTerceirizado !== 'Transportadora' && freteTipoTerceirizado !== 'O Próprio') {
            setFreteTipoTerceirizado('Transportadora')
          }
        }}
      />

      {/* DIÁLOGO PÓS-IMPRESSÃO: "Deseja imprimir sem valor em seguida?" */}
      <Dialog open={postPrintDialogOpen} onOpenChange={setPostPrintDialogOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] flex items-center gap-2">
              <Printer className="h-5 w-5 text-[#5B8C51]" />
              Impressão da Ordem de Serviço
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Você acabou de imprimir a OS com valor. Deseja imprimir a versão técnica{' '}
              <strong>sem valor</strong> em seguida para os operadores de fábrica?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPostPrintDialogOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Não, apenas com valor
            </Button>
            <Button
              type="button"
              onClick={() => {
                setPostPrintDialogOpen(false)
                setTimeout(() => {
                  handlePrint(true)
                }, 150)
              }}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold"
            >
              Sim, Imprimir Sem Valor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE NOTIFICAÇÃO AO FINALIZAR OS */}
      <Dialog open={finishNotificationModalOpen} onOpenChange={setFinishNotificationModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-[#5B8C51]" />
              Notificar Cliente — OS Finalizada
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              A ordem de serviço <strong className="text-[#22301E]">{officialNumber}</strong> foi
              definida como concluída. Deseja enviar a notificação automática ao cliente?
            </DialogDescription>
          </DialogHeader>

          {(() => {
            const client = selectedClient || notificationOrderRecord?.expand?.client
            const clientName = client?.trade_name || client?.name || 'Cliente'
            const hasWhatsApp = Boolean(
              client?.purchase_whatsapp ||
              client?.finance_whatsapp ||
              client?.whatsapp ||
              client?.purchase_phone ||
              client?.phone,
            )
            const hasEmail = Boolean(
              client?.purchase_email ||
              client?.finance_email ||
              client?.invoice_email ||
              client?.email,
            )

            const whatsappUrl = notificationOrderRecord
              ? buildOrderFinishedWhatsAppUrl(
                  notificationOrderRecord,
                  client,
                  user?.name || 'Equipe MRT Busmar',
                  customNotificationTemplate,
                )
              : null

            const mailtoUrl = notificationOrderRecord
              ? buildOrderFinishedMailtoUrl(
                  notificationOrderRecord,
                  client,
                  user?.name || 'Equipe MRT Busmar',
                  customNotificationTemplate,
                )
              : null

            return (
              <div className="space-y-4 py-2 text-xs">
                {/* Resumo do Destinatário */}
                <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#22301E]">{clientName}</span>
                    <span className="text-[10px] text-[#5B8C51] font-semibold bg-[#EDF4E9] px-2 py-0.5 rounded-full">
                      Status: {status === 'pronta' ? 'Pronta / Finalizada' : 'Entregue'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#6E7A68] space-y-0.5">
                    <p>
                      <strong>WhatsApp:</strong>{' '}
                      {client?.purchase_whatsapp ||
                        client?.finance_whatsapp ||
                        client?.whatsapp ||
                        client?.purchase_phone ||
                        client?.phone || (
                          <span className="text-[#C76A5A] italic">Não cadastrado</span>
                        )}
                    </p>
                    <p>
                      <strong>E-mail:</strong>{' '}
                      {client?.purchase_email ||
                        client?.finance_email ||
                        client?.invoice_email ||
                        client?.email || (
                          <span className="text-[#C76A5A] italic">Não cadastrado</span>
                        )}
                    </p>
                  </div>
                </div>

                {/* Aviso quando não tem nem WhatsApp nem e-mail */}
                {!hasWhatsApp && !hasEmail && (
                  <div className="p-3.5 rounded-2xl bg-[#FFF8E6] border border-[#FCE19D] text-[#8C6514] flex items-start gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-[#D9A441] shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-bold text-xs text-[#8C6514]">Envio Manual Necessário!</p>
                      <p className="text-[11px] leading-relaxed">
                        Este cliente não possui WhatsApp nem e-mail cadastrados na ficha. Por favor,
                        solicite o contato comercial do cliente ou realize o contato telefônico /
                        manual com a expedição.
                      </p>
                    </div>
                  </div>
                )}

                {/* Linha utilizada: Vendas / Comercial */}
                <div className="p-2.5 rounded-xl bg-green-50/80 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-[11px] flex items-center justify-between text-green-900 dark:text-green-200">
                  <span className="font-semibold flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-green-600 inline-block" />
                    Canal de Envio Ativo: Linha Vendas & Comercial
                  </span>
                  <span className="font-mono text-[10px] text-green-700 dark:text-green-300">
                    (21) 97993-0116
                  </span>
                </div>

                {/* Informação sobre a prioridade de envio */}
                {hasWhatsApp ? (
                  <p className="text-[11px] text-[#6E7A68]">
                    💡 <strong>Canal preferencial:</strong> WhatsApp (Linha Vendas). Você também
                    pode enviar por e-mail caso prefira formalizar a comunicação.
                  </p>
                ) : hasEmail ? (
                  <div className="p-3 rounded-xl bg-[#EFF5FC] border border-[#BFD9F5] text-[#245D9E] text-[11px]">
                    ⚠️ Cliente sem WhatsApp cadastrado. O envio automático será direcionado para o{' '}
                    <strong>E-mail</strong> do cliente.
                  </div>
                ) : null}

                {/* Botões de Ação de Envio */}
                <div className="flex flex-col sm:flex-row items-stretch gap-2 pt-2">
                  {hasWhatsApp && whatsappUrl ? (
                    <Button
                      type="button"
                      onClick={() => {
                        const targetClientName = client?.name || 'Cliente'
                        createNotification({
                          title: `OS ${officialNumber} enviada por WhatsApp`,
                          message: `Notificação de OS ${officialNumber} enviada via WhatsApp para ${targetClientName}.`,
                          type: 'order_sent_whatsapp',
                          service_order: id && id !== 'novo' ? id : undefined,
                          link: id && id !== 'novo' ? `/ordens-servico/${id}` : undefined,
                          metadata: { orderNumber: officialNumber, clientName: targetClientName },
                        }).catch(() => null)

                        window.open(whatsappUrl, '_blank')
                        setFinishNotificationModalOpen(false)
                        toast({
                          title: 'WhatsApp aberto',
                          description: 'Mensagem pronta para envio com dados da OS.',
                        })
                      }}
                      className="flex-1 h-10 rounded-xl bg-[#25D366] hover:bg-[#20BA5A] text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Enviar por WhatsApp (Preferencial)
                    </Button>
                  ) : null}

                  {hasEmail && mailtoUrl ? (
                    <Button
                      type="button"
                      variant={hasWhatsApp ? 'outline' : 'default'}
                      onClick={() => {
                        const targetClientName = client?.name || 'Cliente'
                        createNotification({
                          title: `OS ${officialNumber} enviada por E-mail`,
                          message: `Notificação de OS ${officialNumber} enviada por e-mail para ${targetClientName}.`,
                          type: 'order_sent_email',
                          service_order: id && id !== 'novo' ? id : undefined,
                          link: id && id !== 'novo' ? `/ordens-servico/${id}` : undefined,
                          metadata: { orderNumber: officialNumber, clientName: targetClientName },
                        }).catch(() => null)

                        window.location.href = mailtoUrl
                        setFinishNotificationModalOpen(false)
                        toast({
                          title: 'E-mail preparado',
                          description: 'Aplicativo de e-mail aberto com mensagem da OS.',
                        })
                      }}
                      className={`flex-1 h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 ${
                        hasWhatsApp
                          ? 'border-[#DCE8D6] text-[#22301E] hover:bg-[#F4F8F2]'
                          : 'bg-[#5B8C51] hover:bg-[#3F6B37] text-white'
                      }`}
                    >
                      <Mail className="h-4 w-4 text-[#5B8C51]" />
                      Enviar por E-mail
                    </Button>
                  ) : null}
                </div>
              </div>
            )
          })()}

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFinishNotificationModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE CANCELAMENTO DA ORDEM DE SERVIÇO (MOTIVO OBRIGATÓRIO + SENHA GERENTE/ADMIN) */}
      <Dialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#C76A5A] flex items-center gap-2">
              <Ban className="h-5 w-5 text-[#C76A5A]" />
              Cancelar Ordem de Serviço?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja cancelar a OS{' '}
              <strong className="text-[#22301E]">{officialNumber}</strong>? O cancelamento exige
              autorização de um gerente ou administrador com validação de senha.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-[#22301E]">
                Motivo do Cancelamento <span className="text-[#C76A5A]">* (obrigatório)</span>
              </Label>
              <Textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Descreva o motivo pelo qual a OS está sendo cancelada..."
                className="rounded-xl border-[#DCE8D6] min-h-[75px] text-xs resize-none"
              />
              {!cancelReason.trim() && (
                <p className="text-[11px] text-[#C76A5A]">
                  O motivo é obrigatório para confirmar o cancelamento.
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-[#22301E]">
                Gerente ou Administrador autorizador <span className="text-[#C76A5A]">*</span>
              </Label>
              <Select
                value={selectedManagerOrAdminEmail}
                onValueChange={setSelectedManagerOrAdminEmail}
              >
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs">
                  <SelectValue placeholder="Selecione um gerente ou administrador..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6]">
                  {managersAndAdminsList.map((m) => (
                    <SelectItem key={m.email} value={m.email} className="text-xs">
                      <span className="font-medium text-[#22301E]">{m.name}</span>{' '}
                      <span className="text-[#6E7A68]">({m.roleTitle})</span>
                    </SelectItem>
                  ))}
                  {managersAndAdminsList.length === 0 && (
                    <SelectItem value={user?.email || 'admin@busmar.com'} className="text-xs">
                      {user?.name || 'Administrador Atual'} ({user?.email})
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-[#22301E]">
                Senha do Gerente ou Administrador <span className="text-[#C76A5A]">*</span>
              </Label>
              <Input
                type="password"
                value={managerPassword}
                onChange={(e) => setManagerPassword(e.target.value)}
                placeholder="Digite a senha para confirmar..."
                className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono"
                autoComplete="current-password"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setCancelModalOpen(false)
                setCancelReason('')
                setManagerPassword('')
              }}
              className="rounded-xl border-[#DCE8D6]"
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={
                cancelling ||
                !cancelReason.trim() ||
                !selectedManagerOrAdminEmail ||
                !managerPassword
              }
              onClick={handleConfirmCancelOrder}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white font-semibold"
            >
              {cancelling ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                  Validando e Cancelando...
                </>
              ) : (
                'Confirmar Cancelamento'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL PÓS-SALVAR: "Enviar a OS?" (WhatsApp / E-mail / Pular) */}
      <Dialog open={postSaveSendModalOpen} onOpenChange={setPostSaveSendModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] flex items-center gap-2">
              <Send className="h-5 w-5 text-[#5B8C51]" />
              Enviar a OS?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              A ordem de serviço <strong className="text-[#22301E]">{officialNumber}</strong> foi
              gravada com sucesso. Deseja enviar agora para o cliente?
            </DialogDescription>
          </DialogHeader>

          {(() => {
            const client = selectedClient || orderRecord?.expand?.client
            const clientName = client?.trade_name || client?.name || 'Cliente'
            const currentOrder: ServiceOrderModel = {
              ...(orderRecord || ({} as any)),
              number: officialNumber,
              order_seq: orderSeq,
              order_year: orderYear,
              client: clientId,
              status,
              commercial_status: commercialStatus,
              service_type: serviceType,
              execution_deadline: executionDeadline,
              total: totalAmount,
              items,
              notes,
              expand: { client },
            } as any

            const whatsappUrl = buildOrderFinishedWhatsAppUrl(
              currentOrder,
              client,
              user?.name || 'Equipe MRT Busmar',
              customNotificationTemplate,
            )
            const mailtoUrl = buildOrderFinishedMailtoUrl(
              currentOrder,
              client,
              user?.name || 'Equipe MRT Busmar',
              customNotificationTemplate,
            )

            return (
              <div className="space-y-3 py-2 text-xs">
                <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6]">
                  <p className="font-bold text-[#22301E]">{clientName}</p>
                  <p className="text-[11px] text-[#6E7A68] mt-0.5">
                    Total:{' '}
                    <strong className="text-[#2E7D32]">{formatCurrencyBRL(totalAmount)}</strong>
                  </p>
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <Button
                    type="button"
                    onClick={() => {
                      if (whatsappUrl) {
                        window.open(whatsappUrl, '_blank')
                        setPostSaveSendModalOpen(false)
                        toast({
                          title: 'WhatsApp aberto',
                          description: 'Mensagem pronta para envio com dados da OS.',
                        })
                      } else {
                        toast({
                          title: 'WhatsApp não cadastrado',
                          description: 'Cliente sem WhatsApp/telefone na ficha.',
                          variant: 'destructive',
                        })
                      }
                    }}
                    className="h-10 rounded-xl bg-[#25D366] hover:bg-[#20BA5A] text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Enviar por WhatsApp
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (mailtoUrl) {
                        window.location.href = mailtoUrl
                        setPostSaveSendModalOpen(false)
                        toast({
                          title: 'E-mail preparado',
                          description: 'Aplicativo de e-mail aberto com mensagem da OS.',
                        })
                      } else {
                        toast({
                          title: 'E-mail não cadastrado',
                          description: 'Cliente sem e-mail cadastrado na ficha.',
                          variant: 'destructive',
                        })
                      }
                    }}
                    className="h-10 rounded-xl border-[#DCE8D6] text-[#22301E] hover:bg-[#F4F8F2] text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Mail className="h-4 w-4 text-[#5B8C51]" />
                    Enviar por E-mail
                  </Button>
                </div>
              </div>
            )
          })()}

          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setPostSaveSendModalOpen(false)}
              className="w-full rounded-xl text-xs text-[#6E7A68] hover:text-[#22301E]"
            >
              Pular / Não enviar agora
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE IMPRESSÃO RÁPIDA DE ETIQUETA DA OS */}
      {(() => {
        const clientName = selectedClient?.trade_name || selectedClient?.name || ''
        let dateStr = ''
        if (issueDate) {
          try {
            const parts = issueDate.split('-')
            if (parts.length === 3) {
              dateStr = `${parts[2]}/${parts[1]}/${parts[0]}`
            } else {
              const d = new Date(issueDate)
              if (!isNaN(d.getTime())) dateStr = d.toLocaleDateString('pt-BR')
            }
          } catch {
            /* ignore */
          }
        }
        if (!dateStr) dateStr = new Date().toLocaleDateString('pt-BR')

        const seller =
          orderResponsible ||
          orderRecord?.order_responsible ||
          orderRecord?.responsible ||
          user?.name ||
          'Marcos Traça'

        const ocValue = purchaseOrderNumber || orderRecord?.purchase_order_number || 'e-mail'
        const propostaValue = refProposalNumber || orderRecord?.ref_proposal_number || '-'

        // Dados do 1º item para padrão inicial / fallback
        const itemsArr = items && Array.isArray(items) ? items : []
        const firstItem = itemsArr[0]
        const firstItemName = firstItem?.name || notes || orderRecord?.description || ''
        const descrPeca = firstItemName || 'Serviço de corte e dobra chapa metálica'

        const firstItemQt = Number(firstItem?.quantity) || 0
        const qtPecasStr =
          firstItemQt > 0
            ? `${firstItemQt} ${(firstItem as any)?.unit || 'UND'}`
            : itemsArr.length > 0
              ? `${itemsArr.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0)} UND`
              : '0 UND'

        const enderecoObra = ''

        const solicitante =
          selectedClient?.contact_person ||
          selectedClient?.purchase_contact ||
          orderRecord?.solicitante ||
          'Comercial'

        const firstItemCode =
          itemsArr.length > 0
            ? (itemsArr[0] as any).code || (itemsArr[0] as any).itemId
              ? String((itemsArr[0] as any).itemId)
                  .slice(-8)
                  .toUpperCase()
              : ''
            : ''
        const codigoVal = firstItemCode || officialNumber

        const rawItemsForLabel = (items && Array.isArray(items) ? items : []).map(
          (it: any, index: number) => ({
            id: it.id || `item_${index}`,
            code: it.code || (it.itemId ? String(it.itemId).slice(-8).toUpperCase() : ''),
            name: it.name || it.description || `Item ${index + 1}`,
            quantity: Number(it.quantity) || 0,
            unit: it.unit || 'UND',
          }),
        )

        return (
          <QuickLabelPrintModal
            isOpen={labelModalOpen}
            onClose={() => setLabelModalOpen(false)}
            title={`Imprimir Etiqueta — OS ${officialNumber}`}
            description="Etiqueta padrão para identificação de peças e volumes desta Ordem de Serviço."
            targetType="os"
            items={rawItemsForLabel}
            defaultVariables={{
              os_numero: officialNumber,
              cliente: clientName,
              data: dateStr,
              vendedor: seller,
              proposta: propostaValue,
              oc: ocValue,
              descricao_peca: descrPeca,
              qt_pecas: qtPecasStr,
              solicitante,
              codigo: codigoVal,
              elev: 'E-01',
            }}
          />
        )
      })()}

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#C76A5A] flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Excluir Ordem de Serviço?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja remover permanentemente a OS{' '}
              <strong className="text-[#22301E]">{officialNumber}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleDeleteOrder}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white"
            >
              {deleting ? 'Excluindo...' : 'Sim, Excluir OS'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
