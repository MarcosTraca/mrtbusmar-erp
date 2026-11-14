import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Printer,
  Plus,
  Trash2,
  Save,
  RotateCw,
  FolderOpen,
  Package,
  Type,
  Barcode,
  QrCode,
  Image as ImageIcon,
  Copy,
  Info,
  HelpCircle,
  FileText,
  Sliders,
  Check,
  Loader2,
  Maximize2,
  X,
  ClipboardList,
  Search,
  Layers,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Group,
  Ungroup,
  PlusCircle,
  Landmark,
  ShieldCheck,
  Square,
  RectangleHorizontal,
  CircleDot,
  Bold,
  Italic,
  Underline,
  Calendar,
} from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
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
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { checkBillingPermission } from '@/services/billingPermissions'
import { getItems, type ItemModel } from '@/services/items'
import { getClients, type ClientModel } from '@/services/clients'
import {
  getServiceOrders,
  getServiceOrderById,
  formatOrderOfficialNumber,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  getLabelTemplates,
  createLabelTemplate,
  updateLabelTemplate,
  deleteLabelTemplate,
  type LabelElement,
  type LabelConfig,
  type LabelTemplateModel,
} from '@/services/labelTemplates'
import { LabelElementRenderer } from '@/components/LabelElementRenderer'
import { LabelPrintSheet } from '@/components/LabelPrintSheet'
import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'
import { formatCurrencyBRL } from '@/lib/formatters'
import {
  getActiveCalibration,
  saveCalibration,
  resetCalibration,
  buildCalibrationElements,
  type LabelCalibrationData,
  DEFAULT_CALIBRATION,
} from '@/services/labelCalibration'
import { Crosshair } from 'lucide-react'
import {
  type DefaultSizeConfig,
  getDefaultLabelSize,
  setDefaultLabelSize,
  getDefaultTemplateForDestination,
  setDefaultTemplateForDestination,
  normalizeLabelVariables,
  resolveLabelContent,
  appendOSDataRowsToTemplate,
} from '@/lib/labelUtils'

const STORAGE_CONFIG_KEY = 'mrt_busmar_label_config_v1'

const DEFAULT_LABEL_CONFIG: LabelConfig = {
  width_mm: 100,
  height_mm: 50,
  marginTop_mm: 0,
  marginBottom_mm: 0,
  marginLeft_mm: 0,
  marginRight_mm: 0,
  // 0.0.702: orientação padrão HORIZONTAL; `rotation` legacy não gira mais nada
  orientation: 'landscape',
  rotation: 0,
  copies: 1,
}

const STORAGE_CUSTOM_PRESETS_KEY = 'mrt_busmar_custom_label_presets_v1'

interface PresetItem {
  id?: string
  label: string
  width: number
  height: number
  isCustom?: boolean
}

// 0.0.706: lista definida pelo usuário — 1ª medida sempre horizontal, 2ª vertical
const DEFAULT_PRESETS: PresetItem[] = [
  { label: '100 x 150 mm', width: 100, height: 150 },
  { label: '100 x 50 mm (Padrão MRT)', width: 100, height: 50 },
  { label: '50 x 30 mm', width: 50, height: 30 },
]

// Exclusão de presets pré-definidos: gravada no localStorage para não voltar ao recarregar
const STORAGE_HIDDEN_PRESETS_KEY = 'mrt_busmar_hidden_default_presets_v1'
const defaultPresetKey = (p: { width: number; height: number }) => `${p.width}x${p.height}`
// O 100 x 50 mm é o padrão do sistema e não pode ser excluído
const NON_DELETABLE_PRESET_KEY = '100x50'

// Variáveis fixas do Padrão de Calibração (constantes de módulo: identidade
// estável — objetos inline recriados a cada render disparavam re-rasterização)
const CALIBRATION_VARS: Record<string, string> = { os_numero: 'CALIB', cliente: 'TESTE' }
const CALIBRATION_VARS_LIST: Record<string, string>[] = [CALIBRATION_VARS]

export default function Etiquetas() {
  const { toast } = useToast()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [isFinanceUser, setIsFinanceUser] = useState(false)
  // Identifica perfil para destaque ou permissão do Financeiro
  useEffect(() => {
    checkBillingPermission(user)
      .then((res) => {
        setIsFinanceUser(res.isAdmin || res.isFinanceRole)
      })
      .catch(() => setIsFinanceUser(false))
  }, [user])

  // Calibração de impressão por régua (Elgin L42 Pro)
  const [calibration, setCalibration] = useState<LabelCalibrationData>(DEFAULT_CALIBRATION)
  const [isCalibratingSheetActive, setIsCalibratingSheetActive] = useState<boolean>(false)
  const [isCalibrationModalOpen, setIsCalibrationModalOpen] = useState<boolean>(false)
  const [measuredWidthInput, setMeasuredWidthInput] = useState<string>('23')
  const [measuredHeightInput, setMeasuredHeightInput] = useState<string>('31')
  const [measuredOffsetXInput, setMeasuredOffsetXInput] = useState<string>('4')
  const [measuredOffsetYInput, setMeasuredOffsetYInput] = useState<string>('14')

  useEffect(() => {
    getActiveCalibration()
      .then((cal) => {
        setCalibration(cal)
        setMeasuredWidthInput(String(cal.measured_width_mm ?? 23))
        setMeasuredHeightInput(String(cal.measured_height_mm ?? 31))
        setMeasuredOffsetXInput(
          String(cal.measured_offset_x_mm ?? (cal.offset_x_mm ? Math.abs(cal.offset_x_mm) : 4)),
        )
        setMeasuredOffsetYInput(
          String(cal.measured_offset_y_mm ?? (cal.offset_y_mm ? Math.abs(cal.offset_y_mm) : 14)),
        )
      })
      .catch((err) => console.warn('Erro ao carregar calibração em Etiquetas:', err))
  }, [])

  // 1. Configuração da etiqueta (padrão gravado no sistema ou 100 x 50 mm da etiqueta MRT)
  const [config, setConfig] = useState<LabelConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CONFIG_KEY)
      if (saved) {
        return JSON.parse(saved)
      }
      // Se não houver config local, usa o tamanho padrão do sistema (100x50mm paisagem)
      const defaultSize = getDefaultLabelSize()
      return {
        ...DEFAULT_LABEL_CONFIG,
        width_mm: defaultSize.width || 100,
        height_mm: defaultSize.height || 50,
      }
    } catch {
      /* ignore */
    }
    const defaultSize = getDefaultLabelSize()
    return {
      ...DEFAULT_LABEL_CONFIG,
      width_mm: defaultSize.width || 100,
      height_mm: defaultSize.height || 50,
    }
  })

  // Salvar config no localStorage sempre que mudar
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config))
    } catch {
      /* ignore */
    }
  }, [config])

  // 2. Elementos da etiqueta (inicia em branco para novo modelo do zero)
  const [elements, setElements] = useState<LabelElement[]>([])

  // Seleção (simples ou múltipla)
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null)
  const [selectedElementIds, setSelectedElementIds] = useState<string[]>([])

  // Sincroniza selectedElementId com selectedElementIds
  const isMultiSelecting = selectedElementIds.length > 1

  // 3. Variáveis de vinculação dinâmica (incluindo variáveis da Ordem de Serviço simplificada e campos extras)
  // 0.0.693 — Variáveis SEMPRE iniciam ZERADAS ao abrir o editor (relato 4):
  // nada de valores de exemplo pré-carregados; só preenchem via CARREGAR OS ou
  // vinculação de produto/cliente. Nada é persistido entre sessões.
  const [variables, setVariables] = useState<Record<string, string>>(() =>
    normalizeLabelVariables({
      codigo: '',
      descricao: '',
      preco: '',
      cliente: '',
      razao_social: '',
      os_numero: '',
      vendedor: '',
      proposta: '',
      oc: '',
      descricao_peca: '',
      qt_pecas: '',
      campo_1: '',
      campo_2: '',
      campo_3: '',
      campo_extra_1: '',
      campo_extra_2: '',
      data: '',
      endereco_obra: '',
      solicitante: '',
      elev: '',
      sequencial: '',
      sequencial_total: '',
    }),
  )

  // 4. Produtos e Clientes do PocketBase para preenchimento rápido
  const [itemsList, setItemsList] = useState<ItemModel[]>([])
  const [clientsList, setClientsList] = useState<ClientModel[]>([])
  const [isProductModalOpen, setIsProductModalOpen] = useState(false)
  const [selectedItemForBind, setSelectedItemForBind] = useState<string>('')
  const [selectedClientForBind, setSelectedClientForBind] = useState<string>('')
  const [loadingItems, setLoadingItems] = useState(false)

  // 5. Arquivos (Templates) salvos no PocketBase
  const [templates, setTemplates] = useState<LabelTemplateModel[]>([])
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false)
  const [templateNameInput, setTemplateNameInput] = useState('')
  const [templateDestinationInput, setTemplateDestinationInput] = useState<
    'geral' | 'financeiro' | 'vendas_producao'
  >('geral')
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null)
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [loadingTemplates, setLoadingTemplates] = useState(false)
  const [filterTemplateTab, setFilterTemplateTab] = useState<
    'todos' | 'geral' | 'financeiro' | 'vendas_producao'
  >('todos')

  // 6. Vinculação de Ordem de Serviço
  const [isOsModalOpen, setIsOsModalOpen] = useState(false)
  const [serviceOrdersList, setServiceOrdersList] = useState<ServiceOrderModel[]>([])
  const [loadingServiceOrders, setLoadingServiceOrders] = useState(false)
  const [osSearchQuery, setOsSearchQuery] = useState('')
  const [selectedOsId, setSelectedOsId] = useState<string>('')

  // Padrões do sistema: tamanho padrão configurado e modelo padrão por finalidade
  const [systemDefaultSize, setSystemDefaultSize] = useState<DefaultSizeConfig>(() =>
    getDefaultLabelSize(),
  )
  const [defaultTemplatesByDest, setDefaultTemplatesByDest] = useState<Record<string, string>>(
    () => {
      return {
        vendas_producao: getDefaultTemplateForDestination('vendas_producao') || '',
        geral: getDefaultTemplateForDestination('geral') || '',
        financeiro: getDefaultTemplateForDestination('financeiro') || '',
      }
    },
  )

  // Marca um modelo como padrão para sua destinação/finalidade
  const handleSetTemplateAsDefault = (tpl: LabelTemplateModel, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    const dest = tpl.destination || 'geral'
    setDefaultTemplateForDestination(dest, tpl.id)
    setDefaultTemplatesByDest((prev) => ({ ...prev, [dest]: tpl.id }))
    toast({
      title: 'Modelo marcado como Padrão!',
      description: `"${tpl.name}" agora é o modelo padrão para a finalidade ${
        dest === 'vendas_producao'
          ? 'Vendas/Produção (OS)'
          : dest === 'financeiro'
            ? 'Financeiro'
            : 'Geral'
      }.`,
    })
  }

  // Marca um tamanho como padrão do sistema
  const handleSetSizeAsSystemDefault = (width: number, height: number, labelName?: string) => {
    const sizeObj: DefaultSizeConfig = {
      width,
      height,
      label: labelName || `${width} x ${height} mm`,
    }
    setDefaultLabelSize(sizeObj)
    setSystemDefaultSize(sizeObj)
    handleApplyPreset(width, height)
    toast({
      title: 'Tamanho padrão do sistema atualizado!',
      description: `O tamanho ${width}x${height} mm agora é o padrão pré-selecionado no sistema.`,
    })
  }

  // Zoom da pré-visualização (escala visual em pixels por mm)
  // 1 mm em 96 DPI é aprox 3.78px. Para telas grandes damos zoom configurável.
  const [previewZoom, setPreviewZoom] = useState<number>(4.0) // 1mm = 4px

  // Presets customizados salvos pelo usuário (Solicitação 5)
  const [customPresets, setCustomPresets] = useState<PresetItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CUSTOM_PRESETS_KEY)
      if (saved) return JSON.parse(saved)
    } catch {
      /* ignore */
    }
    return []
  })
  const [isNewPresetDialogOpen, setIsNewPresetDialogOpen] = useState(false)
  const [newPresetName, setNewPresetName] = useState('')
  const [newPresetWidth, setNewPresetWidth] = useState(98)
  const [newPresetHeight, setNewPresetHeight] = useState(49)
  const [newPresetSetAsDefault, setNewPresetSetAsDefault] = useState(false)

  // Salvar presets customizados no localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_PRESETS_KEY, JSON.stringify(customPresets))
    } catch {
      /* ignore */
    }
  }, [customPresets])

  // Exclusão de presets pré-definidos (0.0.706): lista de chaves ocultas persistida
  const [hiddenDefaultPresetKeys, setHiddenDefaultPresetKeys] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_HIDDEN_PRESETS_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) return parsed.filter((k) => k !== NON_DELETABLE_PRESET_KEY)
      }
    } catch {
      /* ignore */
    }
    return []
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HIDDEN_PRESETS_KEY, JSON.stringify(hiddenDefaultPresetKeys))
    } catch {
      /* ignore */
    }
  }, [hiddenDefaultPresetKeys])

  const allPresets = useMemo(
    () => [
      ...DEFAULT_PRESETS.filter((p) => !hiddenDefaultPresetKeys.includes(defaultPresetKey(p))),
      ...customPresets,
    ],
    [hiddenDefaultPresetKeys, customPresets],
  )

  // Excluir qualquer preset (pré-definido ou customizado). O 100 x 50 mm
  // (padrão do sistema) nunca é excluível.
  const handleDeletePreset = (preset: PresetItem, e: React.MouseEvent) => {
    e.stopPropagation()
    if (defaultPresetKey(preset) === NON_DELETABLE_PRESET_KEY) {
      toast({
        title: 'Tamanho padrão não pode ser excluído',
        description: 'O tamanho 100 x 50 mm é o padrão do sistema e sempre fica disponível.',
        variant: 'destructive',
      })
      return
    }
    if (preset.isCustom && preset.id) {
      setCustomPresets((prev) => prev.filter((p) => p.id !== preset.id))
    } else {
      setHiddenDefaultPresetKeys((prev) => [...prev, defaultPresetKey(preset)])
    }
    toast({
      title: 'Preset removido',
      description: `O tamanho ${preset.width} x ${preset.height} mm foi removido dos presets.`,
    })
  }

  // Linhas-guia (Snap Guides) ativas durante arrasto (Solicitação 3)
  const [activeGuideX, setActiveGuideX] = useState<number | null>(null)
  const [activeGuideY, setActiveGuideY] = useState<number | null>(null)

  // Canvas ref para drag and drop
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const [draggingElementId, setDraggingElementId] = useState<string | null>(null)
  const dragStartOffset = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  // Para arrasto em grupo: guarda as posições iniciais dos elementos selecionados
  const groupInitialPositions = useRef<Record<string, { x: number; y: number }>>({})

  // Carregar produtos, arquivos e templates ao abrir a tela
  useEffect(() => {
    loadTemplatesAndSeed()
    loadItems()
  }, [])

  // Fechar tela de etiquetas ou modais com a tecla ESC (Solicitação do usuário)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.code === 'Escape') {
        // Se QUALQUER overlay/subdialog estiver aberto, o ESC fecha só o overlay
        // (o Radix fecha o próprio Dialog/Select) e NUNCA sai do editor inteiro.
        if (
          isTemplateModalOpen ||
          isProductModalOpen ||
          isNewPresetDialogOpen ||
          isOsModalOpen ||
          isCalibrationModalOpen ||
          document.querySelector('[role="dialog"][data-state="open"]') ||
          document.querySelector('[role="alertdialog"][data-state="open"]') ||
          document.querySelector('[data-radix-popper-content-wrapper]') ||
          document.querySelector('[role="listbox"][data-state="open"]') ||
          document.querySelector('[role="menu"][data-state="open"]')
        ) {
          return
        }
        // Se nenhum modal/overlay estiver aberto, fecha a tela voltando para a página anterior / painel
        if (window.history.length > 1) {
          navigate(-1)
        } else {
          navigate('/')
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [
    isTemplateModalOpen,
    isProductModalOpen,
    isNewPresetDialogOpen,
    isOsModalOpen,
    isCalibrationModalOpen,
    navigate,
  ])

  const loadTemplatesAndSeed = async () => {
    setLoadingTemplates(true)
    try {
      const list = await getLabelTemplates()
      // O usuário solicitou eliminar todos os modelos da lista de Arquivos Salvos
      // e não recriar automaticamente o "Modelo MRT (100x50)".
      // Filtramos qualquer resíduo legado para que a lista de Arquivos Salvos inicie limpa.
      const filtered = list.filter((t) => {
        const lower = (t.name || '').trim().toLowerCase()
        return lower !== 'modelo mrt (100x50)'
      })
      setTemplates(filtered)
    } catch (err) {
      console.warn('Erro ao carregar arquivos de etiquetas:', err)
    } finally {
      setLoadingTemplates(false)
    }
  }

  const loadItems = async () => {
    setLoadingItems(true)
    try {
      const [items, clients] = await Promise.all([getItems(), getClients()])
      setItemsList(items)
      setClientsList(clients)
    } catch (err) {
      console.warn('Erro ao carregar itens para vinculação:', err)
    } finally {
      setLoadingItems(false)
    }
  }

  // Abre modal de vincular Ordem de Serviço e busca lista atualizada
  const handleOpenOsModal = async () => {
    console.log('[LABEL-OS] clique — abrir janela CARREGAR OS (editor /etiquetas)')
    setIsOsModalOpen(true)
    setOsSearchQuery('')
    setSelectedOsId('')
    setLoadingServiceOrders(true)
    try {
      const list = await getServiceOrders()
      console.log('[LABEL-OS] busca no banco concluída — OS listadas:', list.length, {
        primeiras: list.slice(0, 5).map((o) => ({
          id: o.id,
          numero: o.number,
          seq: o.order_seq,
          ano: o.order_year,
        })),
      })
      setServiceOrdersList(list)
      if (list.length === 0) {
        console.warn('[LABEL-OS] busca no banco retornou 0 OS — cadeia para aqui (lista vazia)')
      }
    } catch (err) {
      console.warn('[LABEL-OS] ERRO na busca das ordens de serviço:', err)
      toast({
        title: 'Erro ao carregar ordens de serviço',
        description: 'Não foi possível listar as ordens cadastradas.',
        variant: 'destructive',
      })
    } finally {
      setLoadingServiceOrders(false)
    }
  }

  // Preset de tamanho
  const handleApplyPreset = (width: number, height: number) => {
    setConfig((prev) => ({
      ...prev,
      width_mm: width,
      height_mm: height,
    }))
    toast({
      title: 'Tamanho atualizado',
      description: `Etiqueta configurada para ${width} x ${height} mm.`,
    })
  }

  // Criar e salvar novo tamanho de etiqueta (com opção de gravar como padrão do sistema)
  const handleCreateCustomPreset = () => {
    const w = Number(newPresetWidth)
    const h = Number(newPresetHeight)
    if (!w || w < 10 || !h || h < 10) {
      toast({
        title: 'Dimensões inválidas',
        description: 'Largura e altura mínimas devem ser de pelo menos 10 mm.',
        variant: 'destructive',
      })
      return
    }
    const name = newPresetName.trim() || `${w} x ${h} mm`
    const newPreset: PresetItem = {
      id: `preset_${Date.now()}`,
      label: name,
      width: w,
      height: h,
      isCustom: true,
    }
    setCustomPresets((prev) => [...prev, newPreset])
    handleApplyPreset(w, h)

    if (newPresetSetAsDefault) {
      const sizeObj: DefaultSizeConfig = {
        width: w,
        height: h,
        label: name,
      }
      setDefaultLabelSize(sizeObj)
      setSystemDefaultSize(sizeObj)
      toast({
        title: 'Novo tamanho salvo como PADRÃO!',
        description: `Tamanho "${name}" (${w}x${h} mm) salvo e definido como padrão do sistema.`,
      })
    } else {
      toast({
        title: 'Novo tamanho criado e salvo!',
        description: `Tamanho "${name}" (${w}x${h} mm) salvo nos seus presets.`,
      })
    }

    setIsNewPresetDialogOpen(false)
    setNewPresetName('')
    setNewPresetSetAsDefault(false)
  }

  // Ajustar elemento de imagem para preencher toda a etiqueta
  const handleFitImageToLabel = (id: string) => {
    setElements((prev) =>
      prev.map((el) =>
        el.id === id
          ? { ...el, x_mm: 0, y_mm: 0, width_mm: config.width_mm, height_mm: config.height_mm }
          : el,
      ),
    )
    toast({
      title: 'Imagem ajustada',
      description: 'A imagem agora ocupa toda a área da etiqueta.',
    })
  }

  // Adicionar novo elemento
  const handleAddElement = (type: LabelElement['type']) => {
    const newId = `el_${Date.now()}`
    let newElement: LabelElement

    // Limites úteis respeitando margens da etiqueta configuradas (se houver)
    const marginL = Math.max(0, config.marginLeft_mm || 0)
    const marginR = Math.max(0, config.marginRight_mm || 0)
    const marginT = Math.max(0, config.marginTop_mm || 0)
    const marginB = Math.max(0, config.marginBottom_mm || 0)
    const usableW = Math.max(10, config.width_mm - marginL - marginR)
    const usableH = Math.max(10, config.height_mm - marginT - marginB)

    if (type === 'text') {
      const w = Math.min(40, Math.max(5, usableW - 4))
      const h = 6
      newElement = {
        id: newId,
        type: 'text',
        x_mm: Math.max(0, Math.min(marginL + 2, config.width_mm - w)),
        y_mm: Math.max(0, Math.min(marginT + 2, config.height_mm - h)),
        width_mm: w,
        height_mm: h,
        content: 'Novo Texto',
        fontSize: 10,
        fontFamily: 'Arial',
        fontWeight: 'normal',
        textAlign: 'left',
      }
    } else if (type === 'barcode') {
      // Adequar código de barras estritamente dentro da área útil / banner da etiqueta
      const w = Math.min(45, Math.max(10, usableW - 4))
      const h = Math.min(14, Math.max(6, usableH - 4))
      newElement = {
        id: newId,
        type: 'barcode',
        x_mm: Math.max(0, Math.min(marginL + 2, config.width_mm - w)),
        y_mm: Math.max(0, Math.min(marginT + 3, config.height_mm - h)),
        width_mm: w,
        height_mm: h,
        content: '{codigo}',
        barcodeFormat: 'CODE128',
        displayValue: true,
        fontSize: 8,
      }
    } else if (type === 'qrcode') {
      const side = Math.min(20, Math.max(6, usableW - 4, usableH - 4))
      newElement = {
        id: newId,
        type: 'qrcode',
        x_mm: Math.max(0, Math.min(marginL + 2, config.width_mm - side)),
        y_mm: Math.max(0, Math.min(marginT + 2, config.height_mm - side)),
        width_mm: side,
        height_mm: side,
        content: 'https://mrtbusmar.com.br',
      }
    } else if (type === 'rectangle') {
      const w = Math.min(40, Math.max(5, usableW - 4))
      const h = Math.min(20, Math.max(5, usableH - 4))
      newElement = {
        id: newId,
        type: 'rectangle',
        x_mm: Math.max(0, Math.min(marginL + 2, config.width_mm - w)),
        y_mm: Math.max(0, Math.min(marginT + 2, config.height_mm - h)),
        width_mm: w,
        height_mm: h,
        content: '',
        fillColor: 'transparent',
        borderColor: '#000000',
        borderWidth_mm: 0.5,
        borderRadius_mm: 0,
        borderStyle: 'solid',
      }
    } else if (type === 'square') {
      const side = Math.min(25, Math.max(5, usableH - 4, usableW - 4))
      newElement = {
        id: newId,
        type: 'square',
        x_mm: Math.max(0, Math.min(marginL + 2, config.width_mm - side)),
        y_mm: Math.max(0, Math.min(marginT + 2, config.height_mm - side)),
        width_mm: side,
        height_mm: side,
        content: '',
        fillColor: 'transparent',
        borderColor: '#000000',
        borderWidth_mm: 0.5,
        borderRadius_mm: 0,
        borderStyle: 'solid',
      }
    } else if (type === 'oblong') {
      const w = Math.min(40, Math.max(5, usableW - 4))
      const h = Math.min(16, Math.max(5, usableH - 4))
      newElement = {
        id: newId,
        type: 'oblong',
        x_mm: Math.max(0, Math.min(marginL + 2, config.width_mm - w)),
        y_mm: Math.max(0, Math.min(marginT + 2, config.height_mm - h)),
        width_mm: w,
        height_mm: h,
        content: '',
        fillColor: 'transparent',
        borderColor: '#000000',
        borderWidth_mm: 0.5,
        borderRadius_mm: Math.round((h / 2) * 10) / 10,
        borderStyle: 'solid',
      }
    } else {
      const w = Math.min(20, Math.max(5, usableW - 4))
      const h = Math.min(15, Math.max(5, usableH - 4))
      // Solicitação 6: a imagem da etiqueta tem que vir retângulo com cantos arredondados (raio de 2 mm por padrão)
      newElement = {
        id: newId,
        type: 'image',
        x_mm: Math.max(0, Math.min(marginL + 2, config.width_mm - w)),
        y_mm: Math.max(0, Math.min(marginT + 2, config.height_mm - h)),
        width_mm: w,
        height_mm: h,
        content: 'Logo',
        imageData: '',
        borderRadius_mm: 2,
      }
    }

    setElements((prev) => [...prev, newElement])
    setSelectedElementId(newId)
    setSelectedElementIds([newId])
  }

  // Remover elemento(s)
  const handleDeleteElement = (id: string) => {
    // Se o elemento estiver dentro de um grupo ou se houver seleção múltipla contendo este id
    const targetIds =
      selectedElementIds.includes(id) && selectedElementIds.length > 1 ? selectedElementIds : [id]

    setElements((prev) => prev.filter((el) => !targetIds.includes(el.id)))
    setSelectedElementId(null)
    setSelectedElementIds([])
  }

  // Agrupar elementos selecionados (Solicitação 4)
  const handleGroupSelected = () => {
    if (selectedElementIds.length < 2) {
      toast({
        title: 'Selecione 2 ou mais elementos',
        description: 'Segure Shift e clique nos elementos no canvas ou marque-os para agrupar.',
      })
      return
    }
    const newGroupId = `grp_${Date.now()}`
    setElements((prev) =>
      prev.map((el) => (selectedElementIds.includes(el.id) ? { ...el, groupId: newGroupId } : el)),
    )
    toast({
      title: 'Itens agrupados!',
      description: `${selectedElementIds.length} elementos foram vinculados em um mesmo grupo.`,
    })
  }

  // Desagrupar elementos selecionados (Solicitação 4)
  const handleUngroupSelected = () => {
    // Identifica todos os groupIds presentes na seleção atual
    const selectedElements = elements.filter((el) =>
      selectedElementIds.length > 0
        ? selectedElementIds.includes(el.id)
        : el.id === selectedElementId,
    )
    const groupIdsToClear = new Set(
      selectedElements.map((el) => el.groupId).filter(Boolean) as string[],
    )

    if (groupIdsToClear.size === 0) {
      toast({
        title: 'Nenhum grupo identificado',
        description: 'Os elementos selecionados já são independentes.',
      })
      return
    }

    setElements((prev) =>
      prev.map((el) =>
        el.groupId && groupIdsToClear.has(el.groupId) ? { ...el, groupId: undefined } : el,
      ),
    )
    toast({
      title: 'Itens desagrupados!',
      description: 'Os elementos agora podem ser movidos e editados individualmente.',
    })
  }

  // Duplicar elemento
  const handleDuplicateElement = (el: LabelElement) => {
    const duplicated: LabelElement = {
      ...el,
      id: `el_${Date.now()}`,
      x_mm: Math.min(config.width_mm - el.width_mm, el.x_mm + 2),
      y_mm: Math.min(config.height_mm - el.height_mm, el.y_mm + 2),
    }
    setElements((prev) => [...prev, duplicated])
    setSelectedElementId(duplicated.id)
  }

  // Mover ordem de camada (trazer para frente / enviar para trás)
  const handleMoveLayer = (id: string, direction: 'up' | 'down') => {
    setElements((prev) => {
      const idx = prev.findIndex((el) => el.id === id)
      if (idx === -1) return prev
      const newArr = [...prev]
      if (direction === 'down' && idx > 0) {
        // Enviar para trás (fundo)
        const [item] = newArr.splice(idx, 1)
        newArr.splice(idx - 1, 0, item)
      } else if (direction === 'up' && idx < newArr.length - 1) {
        // Trazer para frente (topo)
        const [item] = newArr.splice(idx, 1)
        newArr.splice(idx + 1, 0, item)
      }
      return newArr
    })
  }

  // Atualizar elemento selecionado
  const updateSelectedElement = (fields: Partial<LabelElement>) => {
    if (!selectedElementId) return
    setElements((prev) =>
      prev.map((el) => (el.id === selectedElementId ? { ...el, ...fields } : el)),
    )
  }

  // Upload de imagem do computador para elemento image (inserção pontual)
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Limite amigável de ~2.5MB para evitar peso excessivo no JSON
    if (file.size > 2.5 * 1024 * 1024) {
      toast({
        title: 'Arquivo muito grande',
        description: 'Por favor, selecione uma imagem de até 2.5MB.',
        variant: 'destructive',
      })
      e.target.value = ''
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string
      if (selectedElement && selectedElement.type === 'image') {
        updateSelectedElement({ imageData: dataUrl, content: file.name })
      } else {
        // Cria elemento de imagem dentro dos limites úteis da etiqueta
        const newId = `el_${Date.now()}`
        const marginL = Math.max(0, config.marginLeft_mm || 0)
        const marginR = Math.max(0, config.marginRight_mm || 0)
        const marginT = Math.max(0, config.marginTop_mm || 0)
        const usableW = Math.max(10, config.width_mm - marginL - marginR)
        const usableH = Math.max(
          10,
          config.height_mm - marginT - Math.max(0, config.marginBottom_mm || 0),
        )
        const w = Math.min(20, Math.max(5, usableW - 4))
        const h = Math.min(15, Math.max(5, usableH - 4))
        const newEl: LabelElement = {
          id: newId,
          type: 'image',
          x_mm: Math.max(0, Math.min(marginL + 2, config.width_mm - w)),
          y_mm: Math.max(0, Math.min(marginT + 2, config.height_mm - h)),
          width_mm: w,
          height_mm: h,
          content: file.name,
          imageData: dataUrl,
          borderRadius_mm: 2,
        }
        setElements((prev) => [...prev, newEl])
        setSelectedElementId(newId)
        setSelectedElementIds([newId])
      }
      toast({
        title: 'Imagem carregada',
        description: 'A imagem foi incluída na etiqueta com sucesso.',
      })
      e.target.value = ''
    }
    reader.readAsDataURL(file)
  }

  // Estado para redimensionamento via alça no canvas
  const [resizingElementId, setResizingElementId] = useState<string | null>(null)
  const resizeStartData = useRef<{
    startX: number
    startY: number
    startW: number
    startH: number
  }>({ startX: 0, startY: 0, startW: 0, startH: 0 })

  // Iniciar redimensionamento no canvas
  const handleResizeHandleMouseDown = (e: React.MouseEvent, el: LabelElement) => {
    e.stopPropagation()
    setSelectedElementId(el.id)
    setResizingElementId(el.id)
    resizeStartData.current = {
      startX: e.clientX,
      startY: e.clientY,
      startW: el.width_mm,
      startH: el.height_mm,
    }
  }

  // Drag and drop do elemento no canvas em escala real
  const handleMouseDown = (e: React.MouseEvent, el: LabelElement) => {
    e.stopPropagation()

    // Suporte a multi-seleção via tecla Shift ou clique
    const isShiftPressed = e.shiftKey
    let updatedSelection: string[] = []

    if (isShiftPressed) {
      if (selectedElementIds.includes(el.id)) {
        updatedSelection = selectedElementIds.filter((id) => id !== el.id)
      } else {
        updatedSelection = [...selectedElementIds, el.id]
      }
    } else {
      // Se clicou num elemento já selecionado na multi-seleção, mantém o grupo selecionado
      if (selectedElementIds.includes(el.id)) {
        updatedSelection = selectedElementIds
      } else if (el.groupId) {
        // Se pertence a um grupo, seleciona todos os elementos do mesmo grupo automaticamente
        const groupMembers = elements
          .filter((item) => item.groupId === el.groupId)
          .map((item) => item.id)
        updatedSelection = groupMembers.length > 0 ? groupMembers : [el.id]
      } else {
        updatedSelection = [el.id]
      }
    }

    setSelectedElementIds(updatedSelection)
    setSelectedElementId(el.id)
    setDraggingElementId(el.id)

    const canvasRect = canvasRef.current?.getBoundingClientRect()
    if (!canvasRect) return

    // Posição do mouse em mm relativa ao canvas
    const mouseX_mm = (e.clientX - canvasRect.left) / previewZoom
    const mouseY_mm = (e.clientY - canvasRect.top) / previewZoom

    dragStartOffset.current = {
      x: mouseX_mm - el.x_mm,
      y: mouseY_mm - el.y_mm,
    }

    // Salva posições iniciais dos itens selecionados para mover em conjunto se agrupados/multi-selecionados
    const positionsMap: Record<string, { x: number; y: number }> = {}
    elements.forEach((item) => {
      if (updatedSelection.includes(item.id)) {
        positionsMap[item.id] = { x: item.x_mm, y: item.y_mm }
      }
    })
    groupInitialPositions.current = positionsMap
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (resizingElementId) {
      const deltaX_mm = (e.clientX - resizeStartData.current.startX) / previewZoom
      const deltaY_mm = (e.clientY - resizeStartData.current.startY) / previewZoom

      setElements((prev) =>
        prev.map((el) => {
          if (el.id !== resizingElementId) return el

          let newW = Math.max(2, Math.round((resizeStartData.current.startW + deltaX_mm) * 10) / 10)
          let newH = Math.max(2, Math.round((resizeStartData.current.startH + deltaY_mm) * 10) / 10)

          if (el.type === 'square') {
            const side = Math.max(newW, newH)
            newW = side
            newH = side
          } else if (el.type === 'oblong') {
            // se o raio não foi customizado, ajusta com base na nova altura
            const autoRadius = Math.round((newH / 2) * 10) / 10
            return {
              ...el,
              width_mm: newW,
              height_mm: newH,
              borderRadius_mm: el.borderRadius_mm !== undefined ? el.borderRadius_mm : autoRadius,
            }
          }

          return { ...el, width_mm: newW, height_mm: newH }
        }),
      )
      return
    }

    if (!draggingElementId || !canvasRef.current) return

    const canvasRect = canvasRef.current.getBoundingClientRect()
    const mouseX_mm = (e.clientX - canvasRect.left) / previewZoom
    const mouseY_mm = (e.clientY - canvasRect.top) / previewZoom

    let rawX = mouseX_mm - dragStartOffset.current.x
    let rawY = mouseY_mm - dragStartOffset.current.y

    const currentEl = elements.find((e) => e.id === draggingElementId)
    if (!currentEl) return

    const elWidth = currentEl.width_mm || 2
    const elHeight = currentEl.height_mm || 2

    // SNAP GUIDES (Linhas-guia imaginárias para centralização e alinhamento) - Solicitação 3
    const SNAP_THRESHOLD_MM = 1.0 // mm de tolerância para grudar na guia
    let snappedX = rawX
    let snappedY = rawY
    let foundGuideX: number | null = null
    let foundGuideY: number | null = null

    // 1. Centro horizontal da etiqueta
    const labelCenterX = config.width_mm / 2
    const currentElCenterX = rawX + elWidth / 2
    if (Math.abs(currentElCenterX - labelCenterX) <= SNAP_THRESHOLD_MM) {
      snappedX = labelCenterX - elWidth / 2
      foundGuideX = labelCenterX
    }

    // 2. Centro vertical da etiqueta
    const labelCenterY = config.height_mm / 2
    const currentElCenterY = rawY + elHeight / 2
    if (Math.abs(currentElCenterY - labelCenterY) <= SNAP_THRESHOLD_MM) {
      snappedY = labelCenterY - elHeight / 2
      foundGuideY = labelCenterY
    }

    // 3. Alinhamento com outros elementos no canvas
    const otherElements = elements.filter(
      (item) => item.id !== draggingElementId && !selectedElementIds.includes(item.id),
    )
    for (const other of otherElements) {
      const otherCenterX = other.x_mm + other.width_mm / 2
      const otherCenterY = other.y_mm + other.height_mm / 2

      // Alinhamento ao centro horizontal do outro elemento
      if (foundGuideX === null && Math.abs(currentElCenterX - otherCenterX) <= SNAP_THRESHOLD_MM) {
        snappedX = otherCenterX - elWidth / 2
        foundGuideX = otherCenterX
      }
      // Alinhamento borda esquerda com borda esquerda
      if (foundGuideX === null && Math.abs(rawX - other.x_mm) <= SNAP_THRESHOLD_MM) {
        snappedX = other.x_mm
        foundGuideX = other.x_mm
      }
      // Alinhamento ao centro vertical do outro elemento
      if (foundGuideY === null && Math.abs(currentElCenterY - otherCenterY) <= SNAP_THRESHOLD_MM) {
        snappedY = otherCenterY - elHeight / 2
        foundGuideY = otherCenterY
      }
      // Alinhamento topo com topo
      if (foundGuideY === null && Math.abs(rawY - other.y_mm) <= SNAP_THRESHOLD_MM) {
        snappedY = other.y_mm
        foundGuideY = other.y_mm
      }
    }

    setActiveGuideX(foundGuideX)
    setActiveGuideY(foundGuideY)

    let newX = Math.round(snappedX * 10) / 10
    let newY = Math.round(snappedY * 10) / 10

    // Trava dentro dos limites da etiqueta garantindo que o elemento caiba inteiro
    const maxX = Math.max(0, config.width_mm - elWidth)
    const maxY = Math.max(0, config.height_mm - elHeight)

    newX = Math.max(0, Math.min(newX, maxX))
    newY = Math.max(0, Math.min(newY, maxY))

    // Se múltiplos itens selecionados ou agrupados, calcular delta e mover todos juntos
    const isMultiMove =
      selectedElementIds.length > 1 && selectedElementIds.includes(draggingElementId)
    const primaryInitial = groupInitialPositions.current[draggingElementId]

    if (isMultiMove && primaryInitial) {
      const deltaX = newX - primaryInitial.x
      const deltaY = newY - primaryInitial.y

      setElements((prev) =>
        prev.map((el) => {
          if (selectedElementIds.includes(el.id)) {
            const initPos = groupInitialPositions.current[el.id]
            if (initPos) {
              const boundedX = Math.max(
                0,
                Math.min(config.width_mm - el.width_mm, initPos.x + deltaX),
              )
              const boundedY = Math.max(
                0,
                Math.min(config.height_mm - el.height_mm, initPos.y + deltaY),
              )
              return {
                ...el,
                x_mm: Math.round(boundedX * 10) / 10,
                y_mm: Math.round(boundedY * 10) / 10,
              }
            }
          }
          return el
        }),
      )
    } else {
      setElements((prev) =>
        prev.map((el) => (el.id === draggingElementId ? { ...el, x_mm: newX, y_mm: newY } : el)),
      )
    }
  }

  const handleMouseUp = () => {
    setDraggingElementId(null)
    setResizingElementId(null)
    setActiveGuideX(null)
    setActiveGuideY(null)
  }

  // Salvar Arquivo (Template) no PocketBase com suporte a Geral / Financeiro / Vendas e Produção
  const handleSaveTemplate = async (
    overrideDestination?: 'geral' | 'financeiro' | 'vendas_producao',
  ) => {
    const targetName = templateNameInput.trim() || 'Nova Etiqueta'
    const targetDest = overrideDestination || templateDestinationInput || 'geral'
    const destLabel =
      targetDest === 'financeiro'
        ? ' (Financeiro)'
        : targetDest === 'vendas_producao'
          ? ' (Vendas/Produção)'
          : ''
    setSavingTemplate(true)
    try {
      if (activeTemplateId) {
        // Atualiza existente
        await updateLabelTemplate(activeTemplateId, {
          name: targetName,
          width_mm: config.width_mm,
          height_mm: config.height_mm,
          elements,
          config,
          destination: targetDest,
        })
        toast({
          title: 'Arquivo atualizado com sucesso!',
          description: `O modelo "${targetName}" foi salvo em Arquivos Salvos${destLabel}.`,
        })
      } else {
        // Verifica se já existe por nome para atualizar em vez de duplicar
        const existingByName = templates.find(
          (t) => t.name.trim().toLowerCase() === targetName.toLowerCase(),
        )
        if (existingByName) {
          await updateLabelTemplate(existingByName.id, {
            name: targetName,
            width_mm: config.width_mm,
            height_mm: config.height_mm,
            elements,
            config,
            destination: targetDest,
          })
          setActiveTemplateId(existingByName.id)
          toast({
            title: 'Arquivo atualizado com sucesso!',
            description: `O modelo "${targetName}" foi salvo em Arquivos Salvos${destLabel}.`,
          })
        } else {
          // Cria novo
          const created = await createLabelTemplate({
            name: targetName,
            width_mm: config.width_mm,
            height_mm: config.height_mm,
            elements,
            config,
            destination: targetDest,
          })
          setActiveTemplateId(created.id)
          toast({
            title: 'Arquivo salvo com sucesso!',
            description: `O modelo "${created.name}" foi gravado em Arquivos Salvos${destLabel}.`,
          })
        }
      }
      setIsTemplateModalOpen(false)
      await loadTemplatesAndSeed()
    } catch (err: any) {
      console.error(err)
      toast({
        title: 'Erro ao salvar arquivo',
        description: err?.message || 'Falha ao persistir arquivo.',
        variant: 'destructive',
      })
    } finally {
      setSavingTemplate(false)
    }
  }

  // Abre diretamente o modal de salvar arquivo com destinação pré-definida
  const handleOpenSaveModal = (
    destination: 'geral' | 'financeiro' | 'vendas_producao' = 'geral',
  ) => {
    setTemplateDestinationInput(destination)
    if (!templateNameInput.trim()) {
      const activeObj = activeTemplateId ? templates.find((t) => t.id === activeTemplateId) : null
      if (activeObj) {
        setTemplateNameInput(activeObj.name)
      } else {
        const defaultName =
          destination === 'financeiro'
            ? 'Etiqueta Financeiro MRT'
            : destination === 'vendas_producao'
              ? 'Etiqueta OS MRT'
              : 'Nova Etiqueta'
        setTemplateNameInput(defaultName)
      }
    }
    setIsTemplateModalOpen(true)
  }

  // Ação rápida: Salvar diretamente para o Financeiro
  const handleDirectSaveFinanceiro = () => {
    handleOpenSaveModal('financeiro')
  }

  // Ação rápida: Salvar diretamente para Vendas / Produção (Ordens de Serviço)
  const handleDirectSaveVendasProducao = () => {
    handleOpenSaveModal('vendas_producao')
  }

  // Carregar Arquivo selecionado
  const handleLoadTemplate = (tpl: LabelTemplateModel) => {
    setActiveTemplateId(tpl.id)
    setTemplateNameInput(tpl.name)
    setTemplateDestinationInput(tpl.destination || 'geral')
    const tplConfigObj =
      tpl.config && typeof tpl.config === 'object' ? (tpl.config as Partial<LabelConfig>) : {}
    setConfig((prev) => ({
      ...prev,
      width_mm: tpl.width_mm || prev.width_mm,
      height_mm: tpl.height_mm || prev.height_mm,
      ...tplConfigObj,
    }))
    if (Array.isArray(tpl.elements) && tpl.elements.length > 0) {
      setElements(tpl.elements)
      setSelectedElementId(tpl.elements[0].id)
      setSelectedElementIds([tpl.elements[0].id])
    }
    setIsTemplateModalOpen(false)
    toast({
      title: 'Arquivo carregado',
      description: `O arquivo "${tpl.name}" está pronto para edição ou impressão.`,
    })
  }

  // Duplicar como variação
  const handleDuplicateTemplate = (tpl: LabelTemplateModel) => {
    const variationName = `${tpl.name} (variação)`
    setActiveTemplateId(null) // Novo arquivo desacoplado do id original
    setTemplateNameInput(variationName)
    const tplConfigObj =
      tpl.config && typeof tpl.config === 'object' ? (tpl.config as Partial<LabelConfig>) : {}
    setConfig((prev) => ({
      ...prev,
      width_mm: tpl.width_mm || prev.width_mm,
      height_mm: tpl.height_mm || prev.height_mm,
      ...tplConfigObj,
    }))
    if (Array.isArray(tpl.elements) && tpl.elements.length > 0) {
      // Clona os elementos gerando novos IDs para evitar colisão
      const clonedElements = tpl.elements.map((el) => ({
        ...el,
        id: `el_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      }))
      setElements(clonedElements)
      setSelectedElementId(clonedElements[0].id)
    }
    setIsTemplateModalOpen(false)
    toast({
      title: 'Variação criada no editor',
      description: `O modelo "${variationName}" foi aberto para edição sem alterar o original. Clique em Salvar para gravá-lo.`,
    })
  }

  // Excluir Arquivo
  const handleDeleteTemplate = async (id: string, name: string) => {
    if (!confirm(`Deseja realmente excluir o arquivo "${name}"?`)) return
    try {
      await deleteLabelTemplate(id)
      if (activeTemplateId === id) {
        setActiveTemplateId(null)
      }
      toast({
        title: 'Arquivo excluído',
        description: `O arquivo "${name}" foi removido do sistema.`,
      })
      loadTemplatesAndSeed()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir arquivo',
        description: err?.message,
        variant: 'destructive',
      })
    }
  }

  // Vinculação automática com item/produto
  const handleApplyProductBind = () => {
    const item = itemsList.find((i) => i.id === selectedItemForBind)
    const client = clientsList.find((c) => c.id === selectedClientForBind)

    if (!item && !client) {
      toast({
        title: 'Selecione um produto ou cliente',
        description: 'Escolha ao menos um registro para preencher as variáveis.',
        variant: 'destructive',
      })
      return
    }

    setVariables((prev) =>
      normalizeLabelVariables({
        ...prev,
        codigo: item?.id ? String(item.id).slice(-8).toUpperCase() : prev.codigo,
        descricao: item?.name || prev.descricao,
        descricao_peca: item?.name || prev.descricao_peca,
        preco:
          item?.price !== undefined && item.price !== null
            ? formatCurrencyBRL(item.price).replace('R$', '').trim()
            : prev.preco,
        cliente: client?.name || prev.cliente,
      }),
    )

    setIsProductModalOpen(false)
    toast({
      title: 'Variáveis vinculadas!',
      description: `Dados de "${item?.name || client?.name}" aplicados à etiqueta.`,
    })
  }

  // Vinculação automática com Ordem de Serviço cadastrada
  const [isApplyingOs, setIsApplyingOs] = useState(false)
  const handleApplyOsBind = async () => {
    if (isApplyingOs) return
    const osBase = serviceOrdersList.find((o) => o.id === selectedOsId)
    if (!osBase) {
      toast({
        title: 'Selecione uma Ordem de Serviço',
        description: 'Escolha uma OS da lista para vincular os dados.',
        variant: 'destructive',
      })
      return
    }

    setIsApplyingOs(true)
    try {
      // v0.0.688: a lista do modal vem de getServiceOrders() sem expand/itens
      // parseados — cliente, vendedor e itens saíam vazios. Rebusca a OS COMPLETA
      // (expand client/responsible_user + itens normalizados) antes de aplicar.
      let os = osBase
      try {
        os = await getServiceOrderById(osBase.id)
      } catch (err) {
        console.warn('Erro ao buscar dados completos da OS:', err)
      }

      console.log('[LABEL-OS] aplicar — OS completa buscada', {
        id: os.id,
        numero: os.number,
        order_seq: os.order_seq,
        order_year: os.order_year,
        proposta: os.ref_proposal_number,
        itens: Array.isArray(os.items) ? os.items.length : 0,
      })
      // 0.0.696: a etiqueta leva SÓ o numeral "x/26" (sem o prefixo "OS nº"/"PS nº")
      const officialNum = formatOrderOfficialNumber(os.number, os.order_seq, os.order_year)
        .replace(/^OS\s*n[ºo°]?\s*/i, '')
        .trim()
      const c = os.expand?.client
      const clientName = c?.trade_name || c?.name || os.client || ''

      // Data formatada
      let dateStr = ''
      if (os.issue_date) {
        try {
          const d = new Date(os.issue_date)
          if (!isNaN(d.getTime())) {
            dateStr = d.toLocaleDateString('pt-BR')
          }
        } catch {
          /* ignore */
        }
      }
      if (!dateStr) {
        dateStr = new Date().toLocaleDateString('pt-BR')
      }

      // Vendedor / Responsável
      const seller =
        os.order_responsible ||
        os.responsible ||
        os.expand?.responsible_user?.name ||
        'Marcos Traça'

      // Pedido de compra / OC: caso tenha traz, se não vir em branco
      const rawOc = os.purchase_order_number || ''
      const ocValue =
        rawOc && rawOc.trim().toLowerCase() !== 'e-mail' && rawOc.trim() !== '-' ? rawOc.trim() : ''

      // Proposta
      // 0.0.696: só o numeral "x/26" — "PS nº 1/26" vinha inteiro do cadastro
      const propostaValue = String(os.ref_proposal_number || '').match(/(\d{1,4})\s*\/\s*(\d{2,4})/)
        ? (String(os.ref_proposal_number).match(/(\d{1,4})\s*\/\s*(\d{2,4})/) as RegExpMatchArray)
            .slice(1, 3)
            .join('/')
        : ''

      // Itens da OS: para a miniatura e editor, preencher com os dados do 1º item da OS
      const items = os.items && Array.isArray(os.items) ? os.items : []
      const firstItem = items[0]
      const descrPeca = firstItem?.name || firstItem?.description || os.description || ''
      const firstQt = Number(firstItem?.quantity) || 0
      const qtPecasStr =
        firstQt > 0
          ? `${firstQt} ${firstItem?.unit || 'UND'}`
          : items.length > 0
            ? `${items.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0)} UND`
            : '0 UND'

      const enderecoObra = ''

      // Solicitante
      const solicitante = c?.contact_person || 'Comercial'

      // Código do 1º item da OS
      const firstItemCode = firstItem
        ? firstItem.code ||
          (firstItem.itemId ? String(firstItem.itemId).slice(-8).toUpperCase() : '')
        : ''
      const codigoVal = firstItemCode || ''

      // Zera TODOS os sinônimos antes de gravar: resíduos normalizados de uma
      // vinculação anterior (numero_proposta, descricao, ps, numero, cliente etc.)
      // tinham precedência no normalizeLabelVariables e mascaravam os valores
      // novos — por isso a OS escolhida não aparecia nos campos/na pré-visualização.
      // (Espalhado via objeto: chaves duplicadas no mesmo literal quebram o tsc.)
      const clearedOsSynonyms: Record<string, string> = {}
      const synonymKeys = [
        'cliente',
        'nome_cliente',
        'client',
        'os_numero',
        'os',
        'numero_os',
        'numero',
        'ordem_servico',
        'so_number',
        'data',
        'data_emissao',
        'emissao',
        'data_os',
        'vendedor',
        'responsavel',
        'vendedor_nome',
        'proposta',
        'numero_proposta',
        'proposta_numero',
        'ps',
        'oc',
        'ordem_compra',
        'pc',
        'pedido_compra',
        'numero_oc',
        'codigo',
        'cod',
        'ref',
        'codigo_peca',
        'codigo_item',
        'descricao_peca',
        'descricao',
        'peca',
        'servico',
        'item',
        'produto',
        'descricao_do_item',
        'qt_pecas',
        'quantidade',
        'qtd',
        'qtde',
        'pecas',
        'qt',
        'solicitante',
        'contato',
        'endereco_obra',
      ]
      synonymKeys.forEach((k) => {
        clearedOsSynonyms[k] = ''
      })

      setVariables((prev) =>
        normalizeLabelVariables({
          ...prev,
          ...clearedOsSynonyms,
          // Valores novos POR ÚLTIMO — vencem qualquer resíduo de sessão anterior:
          os_numero: officialNum,
          cliente: clientName,
          vendedor: seller,
          data: dateStr,
          proposta: propostaValue,
          oc: ocValue,
          descricao_peca: descrPeca,
          qt_pecas: qtPecasStr,
          codigo: codigoVal,
          solicitante,
          endereco_obra: enderecoObra,
          elev: 'E-01',
          sequencial: '1',
          sequencial_total: `1/${config.copies || 1}`,
        }),
      )

      console.log('[LABEL-OS] aplicar — bind concluído no estado do editor', {
        os_numero: officialNum,
        cliente: clientName,
        proposta: propostaValue,
        descricao_peca: descrPeca,
      })

      // 0.0.705 — o append das linhas de dados NÃO acontece mais aqui via
      // setElements: grava linhas dinâmicas no estado editável corrompia o
      // SALVAR (o modelo passava a persistir as linhas com tokens) e dependia
      // de este fluxo chegar até o fim. A pré-visualização e a impressão agora
      // derivam os elementos com as linhas de dados em `elementsWithOsData`
      // (logo abaixo), reagindo a `variables.os_numero` — mesma política do
      // modal da OS (QuickLabelPrintModal ~330–349), que o usuário confirmou
      // funcionar. Idempotente: appendOSDataRowsToTemplate não duplica quando
      // o modelo já tem tokens dinâmicos.

      // RASTRO: confirma que as variáveis chegaram ao estado do editor — é
      // ELAS que disparam o derived `elementsWithOsData` na pré-visualização.
      console.log('[LABEL-OS] aplicar — pré-visualização do editor recebe variables', {
        os_numero: officialNum,
        cliente: clientName,
        data: dateStr,
        vendedor: seller,
      })

      setIsOsModalOpen(false)
      toast({
        title: 'Ordem de Serviço vinculada!',
        description: `Variáveis da OS ${officialNum} aplicadas com sucesso.`,
      })
    } finally {
      setIsApplyingOs(false)
    }
  }

  // Impressão DIRETA na impressora térmica (v0.0.679 — sem caminho de PDF):
  // incrementa o seq de pedido e o LabelPrintSheet dispara o window.print()
  // sozinho, só depois de rasterizar e carregar as etiquetas no portal.
  const [isPrintingDirect, setIsPrintingDirect] = useState(false)
  const [printRequestSeq, setPrintRequestSeq] = useState(0)
  const handlePrint = () => {
    if (isPrintingDirect) return
    if (!elements || elements.length === 0) {
      toast({
        title: 'Etiqueta vazia',
        description: 'Adicione pelo menos um elemento antes de imprimir.',
        variant: 'destructive',
      })
      return
    }
    setIsCalibratingSheetActive(false)
    setIsPrintingDirect(true)
    setPrintRequestSeq((s) => s + 1)
  }

  // Imprimir Padrão de Calibração
  const handlePrintCalibrationPattern = () => {
    if (isPrintingDirect) return
    setIsCalibratingSheetActive(true)
    setIsPrintingDirect(true)
    toast({
      title: 'Gerando Padrão de Calibração...',
      description: 'Imprima na Elgin e meça com régua o quadrado de 33mm.',
    })
    setPrintRequestSeq((s) => s + 1)
  }

  const handleSaveCalibration = async () => {
    const measuredW = parseFloat(measuredWidthInput.replace(',', '.')) || 33
    const measuredH = parseFloat(measuredHeightInput.replace(',', '.')) || 33
    const measuredOffX = parseFloat(measuredOffsetXInput.replace(',', '.')) || 0
    const measuredOffY = parseFloat(measuredOffsetYInput.replace(',', '.')) || 0

    if (measuredW <= 5 || measuredH <= 5) {
      toast({
        title: 'Medida inválida',
        description: 'A largura medida deve ser maior que 5mm.',
        variant: 'destructive',
      })
      return
    }

    const factorX = Number((33 / measuredW).toFixed(4))
    const factorY = Number((33 / measuredH).toFixed(4))
    const compOffsetX = -Math.abs(measuredOffX)
    const compOffsetY = -Math.abs(measuredOffY)

    const updated: LabelCalibrationData = {
      printer_name: 'Elgin L42 Pro',
      scale_x: factorX,
      scale_y: factorY,
      offset_x_mm: compOffsetX,
      offset_y_mm: compOffsetY,
      measured_width_mm: measuredW,
      measured_height_mm: measuredH,
      measured_offset_x_mm: measuredOffX,
      measured_offset_y_mm: measuredOffY,
      is_active: true,
    }

    await saveCalibration(updated)
    setCalibration(updated)
    setIsCalibratingSheetActive(false)
    setIsCalibrationModalOpen(false)

    toast({
      title: 'Calibração salva com sucesso!',
      description: `Escala X: ${factorX.toFixed(4)} | Y: ${factorY.toFixed(4)} | Offsets: X ${compOffsetX}mm, Y ${compOffsetY}mm aplicados em toda impressão.`,
    })
  }

  const handleResetCalibration = async () => {
    const res = await resetCalibration()
    setCalibration(res)
    setMeasuredWidthInput(String(res.measured_width_mm || 23))
    setMeasuredHeightInput(String(res.measured_height_mm || 31))
    setMeasuredOffsetXInput(String(res.measured_offset_x_mm || 4))
    setMeasuredOffsetYInput(String(res.measured_offset_y_mm || 14))
    toast({
      title: 'Calibração redefinida',
      description: `Calibração ativa restaurada (Escala X: ${res.scale_x.toFixed(4)} / Y: ${res.scale_y.toFixed(4)} / Offsets: ${res.offset_x_mm}mm, ${res.offset_y_mm}mm).`,
    })
  }

  // v0.0.683: OBJETOS MEMORIZADOS para a folha de impressão — o LabelPrintSheet
  // re-rasteriza quando QUALQUER prop muda de identidade. Objetos/arrays inline
  // recriados a cada render causavam re-rasterização em loop, resetando
  // imagesLoaded e adiando o window.print() até o timeout de 8s (o relato
  // "está demorando muito e não está indo"). Mesmo tratamento do modal da OS (0.0.680).
  const calibrationElements = useMemo(() => buildCalibrationElements(), [])
  const calibrationPrintConfig = useMemo(
    () => ({
      width_mm: 100,
      height_mm: 50,
      copies: 1,
      marginTop_mm: 0,
      marginBottom_mm: 0,
      marginLeft_mm: 0,
      marginRight_mm: 0,
      orientation: 'landscape',
      rotation: 0,
    }),
    [],
  )
  const sheetVariablesList = useMemo(
    () =>
      Array.from({ length: Math.max(1, config.copies || 1) }, (_, i) => ({
        ...variables,
        sequencial: String(i + 1),
        sequencial_total: `${i + 1}/${Math.max(1, config.copies || 1)}`,
      })),
    [variables, config.copies],
  )

  // v0.0.685: Logo da empresa (company_profile) para a rasterização térmica —
  // carregada uma única vez; falha de rede apenas remove a logo, nunca quebra.
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    getCompanyProfile()
      .then((profile) => {
        if (!alive) return
        setCompanyLogoUrl(getCompanyLogoUrl(profile))
      })
      .catch(() => {
        if (alive) setCompanyLogoUrl(null)
      })
    return () => {
      alive = false
    }
  }, [])

  // 0.0.705 — A PRÉ-VISUALIZAÇÃO (e a impressão) do editor derivam SEMPRE os
  // elementos com as linhas de dados da OS anexadas, mesma política do modal da
  // OS (QuickLabelPrintModal ~330–349, que funciona). O append via setElements
  // dentro de handleApplyOsBind (0.0.704) dependia de o fluxo chegar até lá —
  // se falhasse silenciosamente, o painel "Pré-visualização da Etiqueta"
  // continuava mostrando só o cabeçalho do modelo. Aqui o derivado reage ao
  // estado `elements` e a `variables.os_numero`: sem OS carregada, a prévia
  // mostra o modelo exatamente como desenhado; com OS carregada, as linhas
  // (OS Nº, CLIENTE, VENDEDOR…) aparecem abaixo do cabeçalho. Idempotente:
  // appendOSDataRowsToTemplate não duplica quando o modelo já tem tokens.
  const elementsWithOsData = useMemo(() => {
    if (!variables.os_numero || !String(variables.os_numero).trim()) return elements
    const withData = appendOSDataRowsToTemplate(elements)
    console.log('[LABEL-OS] pré-visualização do editor — elementos com dados da OS', {
      antes: elements.length,
      depois: withData.length,
      os_numero: variables.os_numero,
    })
    return withData
  }, [elements, variables.os_numero])

  const selectedElement = elements.find((el) => el.id === selectedElementId)

  // Filtro de Ordens de Serviço na busca
  const filteredServiceOrders = serviceOrdersList.filter((os) => {
    if (!osSearchQuery.trim()) return true
    const q = osSearchQuery.toLowerCase()
    const clientName = os.expand?.client?.name?.toLowerCase() || ''
    const num = (os.number || '').toLowerCase()
    const desc = (os.description || '').toLowerCase()
    const oc = (os.purchase_order_number || '').toLowerCase()
    return clientName.includes(q) || num.includes(q) || desc.includes(q) || oc.includes(q)
  })

  return (
    <div className="space-y-6 w-full max-w-full pb-16 animate-fade-in print:p-0 min-w-0 overflow-x-clip">
      {/* Componente Invisível na Tela que Renderiza as Cópias para o window.print() */}
      <LabelPrintSheet
        config={isCalibratingSheetActive ? calibrationPrintConfig : config}
        elements={isCalibratingSheetActive ? calibrationElements : elementsWithOsData}
        variables={isCalibratingSheetActive ? CALIBRATION_VARS : variables}
        variablesList={isCalibratingSheetActive ? CALIBRATION_VARS_LIST : sheetVariablesList}
        calibration={calibration}
        skipCalibration={isCalibratingSheetActive}
        companyLogoUrl={companyLogoUrl}
        printRequestSeq={printRequestSeq}
        onAfterPrint={() => {
          setIsPrintingDirect(false)
          setIsCalibratingSheetActive(false)
        }}
      />

      {/* Topo / Cabeçalho da Página: Título e Botões na HORIZONTAL na mesma linha */}
      <div className="bg-white dark:bg-[#161D15] rounded-3xl p-5 sm:p-6 border border-[#DCE8D6] dark:border-[#2C3629] shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-4 print:hidden">
        {/* Botões de Ação na Horizontal */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {/* SALVAR ARQUIVO (Ação principal de salvar modelo) */}
          <Button
            type="button"
            onClick={() => handleOpenSaveModal('geral')}
            className="h-10 px-4 rounded-xl bg-[#2D5A27] hover:bg-[#22451D] text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-xs"
            title="Salvar a etiqueta atual como arquivo/modelo salvo geral"
          >
            <Save className="h-4 w-4 text-emerald-300" />
            <span>Salvar Arquivo</span>
          </Button>

          {/* SALVAR ARQUIVO FINANCEIRO */}
          <Button
            type="button"
            onClick={handleDirectSaveFinanceiro}
            className="h-10 px-3.5 rounded-xl bg-gradient-to-r from-amber-700 to-amber-800 hover:from-amber-800 hover:to-amber-900 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-xs"
            title="Salvar modelo destinado ao setor Financeiro"
          >
            <Landmark className="h-4 w-4 text-amber-300" />
            <span>Salvar p/ Financeiro</span>
          </Button>

          {/* SALVAR PADRÃO OS (Ordens de Serviço) - Renomeado conforme solicitado pelo usuário */}
          <Button
            type="button"
            onClick={handleDirectSaveVendasProducao}
            className="h-10 px-3.5 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-800 hover:from-blue-800 hover:to-indigo-900 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-xs"
            title="Salvar modelo padrão destinado a Ordens de Serviço (Vendas/Produção)"
          >
            <ClipboardList className="h-4 w-4 text-blue-200" />
            <span>Salvar Padrão OS</span>
          </Button>

          {/* ARQ. SALVOS */}
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsTemplateModalOpen(true)}
            className="h-10 px-3.5 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            title="Abrir a lista de modelos de etiquetas salvos"
          >
            <FolderOpen className="h-4 w-4" />
            <span>Arq. Salvos ({templates.length})</span>
          </Button>

          {/* VINCULAR PRODUTO */}
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsProductModalOpen(true)}
            className="h-10 px-3.5 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
          >
            <Package className="h-4 w-4" />
            <span>Vincular Produto</span>
          </Button>

          {/* CARREGAR OS */}
          <Button
            type="button"
            variant="outline"
            onClick={handleOpenOsModal}
            className="h-10 px-3.5 rounded-xl border-[#5B8C51] bg-[#FAFDF9] dark:bg-[#1A2318] text-[#2D5A27] dark:text-[#9AD88F] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            title="Vincular dados de uma Ordem de Serviço cadastrada ({os_numero}, {cliente}, etc.)"
          >
            <ClipboardList className="h-4 w-4 text-[#5B8C51]" />
            <span>Carregar OS</span>
          </Button>

          {/* CALIBRAÇÃO POR RÉGUA */}
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsCalibrationModalOpen(true)}
            className="h-10 px-3.5 rounded-xl border-[#3F6B37] bg-white dark:bg-[#161D15] text-[#2D5A27] dark:text-[#9AD88F] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            title={`Calibração da Elgin L42 Pro (Escala: ${calibration.scale_x.toFixed(2)}x / Offsets: ${calibration.offset_x_mm}mm)`}
          >
            <Crosshair className="h-4 w-4 text-[#5B8C51]" />
            <span>Calibrar Régua</span>
          </Button>

          {/* IMPRIMIR: transformar em botão de ÍCONE (só o ícone de impressora, com tooltip "Imprimir"), sem texto */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  size="icon"
                  onClick={handlePrint}
                  disabled={isPrintingDirect}
                  className="h-10 w-10 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white shadow-[0_2px_10px_rgba(91,140,81,0.25)] flex items-center justify-center shrink-0"
                  aria-label="Imprimir via Navegador"
                >
                  {isPrintingDirect ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Printer className="h-5 w-5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Imprimir Navegador ({config.copies || 1}x)</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Grid de 2 Colunas: Configurações & Elementos (Esquerda) vs Canvas de Pré-Visualização (Direita) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 xl:gap-6 print:hidden min-w-0 max-w-full">
        {/* Painel Esquerdo: 5 Colunas */}
        <div className="xl:col-span-5 space-y-5 min-w-0">
          {/* Aba de Controles */}
          <div className="bg-white dark:bg-[#161D15] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-2xs">
            <Tabs defaultValue="elementos">
              <TabsList className="grid grid-cols-3 mb-4 bg-[#F4F8F2] dark:bg-[#1E251C] p-1 rounded-xl">
                <TabsTrigger value="elementos" className="text-xs font-semibold rounded-lg">
                  1º Elementos
                </TabsTrigger>
                <TabsTrigger value="tamanho" className="text-xs font-semibold rounded-lg">
                  2º Tamanho & Papel
                </TabsTrigger>
                <TabsTrigger value="variaveis" className="text-xs font-semibold rounded-lg">
                  3º Variáveis
                </TabsTrigger>
              </TabsList>

              {/* ABA 1: ELEMENTOS */}
              <TabsContent value="elementos" className="space-y-4">
                {/* Botões para Adicionar Elementos */}
                <div>
                  <Label className="text-xs font-bold text-[#6E7A68] dark:text-[#9AAB96] uppercase tracking-wider block mb-2">
                    Adicionar à Etiqueta
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddElement('text')}
                      className="h-9 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] text-xs font-semibold flex items-center justify-start gap-2"
                    >
                      <Type className="h-4 w-4" />
                      <span>+ Texto Livre</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const newId = `el_${Date.now()}`
                        const marginL = Math.max(0, config.marginLeft_mm || 0)
                        const marginR = Math.max(0, config.marginRight_mm || 0)
                        const marginT = Math.max(0, config.marginTop_mm || 0)
                        const usableW = Math.max(10, config.width_mm - marginL - marginR)
                        const w = Math.min(30, Math.max(10, usableW - 4))
                        const h = 5.5
                        const newEl: LabelElement = {
                          id: newId,
                          type: 'text',
                          x_mm: Math.max(0, Math.min(marginL + 2, config.width_mm - w)),
                          y_mm: Math.max(0, Math.min(marginT + 2, config.height_mm - h)),
                          width_mm: w,
                          height_mm: h,
                          content: 'Seq: {sequencial}',
                          fontSize: 9,
                          fontFamily: 'Arial',
                          fontWeight: 'bold',
                          fontStyle: 'normal',
                          textAlign: 'left',
                        }
                        setElements((prev) => [...prev, newEl])
                        setSelectedElementId(newId)
                        toast({
                          title: 'Número Sequencial adicionado!',
                          description: 'Elemento com a tag {sequencial} inserido na etiqueta.',
                        })
                      }}
                      className="h-9 rounded-xl border-[#5B8C51] bg-[#FAFDF9] dark:bg-[#1A2218] text-[#2D5A27] dark:text-[#9AD88F] text-xs font-semibold flex items-center justify-start gap-2 shadow-2xs"
                      title="Inserir um campo com número sequencial {sequencial}"
                    >
                      <Plus className="h-4 w-4 text-[#5B8C51]" />
                      <span>+ Sequencial</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const newId = `el_${Date.now()}`
                        const hasExtra1 = elements.some((el) =>
                          el.content.includes('{campo_extra_1}'),
                        )
                        const extraKey = hasExtra1 ? 'campo_extra_2' : 'campo_extra_1'
                        const extraLabel = hasExtra1 ? 'Campo Extra 2' : 'Campo Extra 1'
                        const marginL = Math.max(0, config.marginLeft_mm || 0)
                        const marginR = Math.max(0, config.marginRight_mm || 0)
                        const marginT = Math.max(0, config.marginTop_mm || 0)
                        const usableW = Math.max(10, config.width_mm - marginL - marginR)
                        const w = Math.min(95, Math.max(10, usableW - 4))
                        const h = 4.5
                        const newEl: LabelElement = {
                          id: newId,
                          type: 'text',
                          x_mm: Math.max(0, Math.min(marginL + 2, config.width_mm - w)),
                          y_mm: Math.max(0, Math.min(config.height_mm - h - 2, marginT + 2)),
                          width_mm: w,
                          height_mm: h,
                          content: `${extraLabel}: {${extraKey}}`,
                          fontSize: 6,
                          fontFamily: 'Arial',
                          fontWeight: 'normal',
                          fontStyle: 'normal',
                          textAlign: 'left',
                          borderWidth_px: 1,
                          borderColor: '#CCCCCC',
                        }
                        setElements((prev) => [...prev, newEl])
                        setSelectedElementId(newId)
                        toast({
                          title: 'Campo extra incluído!',
                          description: `${extraLabel} inserido na etiqueta. Você pode editá-lo ou reposicioná-lo livremente.`,
                        })
                      }}
                      className="h-9 rounded-xl border-[#5B8C51] bg-[#FAFDF9] dark:bg-[#1A2218] text-[#2D5A27] dark:text-[#9AD88F] text-xs font-semibold flex items-center justify-start gap-2 shadow-2xs"
                      title="Inserir um novo campo extra opcional na etiqueta"
                    >
                      <Plus className="h-4 w-4 text-[#5B8C51]" />
                      <span>+ Campo Extra</span>
                    </Button>

                    {/* Formas desenháveis solicitadas: Retângulo, Quadrado, Oblongo */}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddElement('rectangle')}
                      className="h-9 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] text-xs font-semibold flex items-center justify-start gap-2"
                      title="Inserir Retângulo ajustável"
                    >
                      <RectangleHorizontal className="h-4 w-4" />
                      <span>+ Retângulo</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddElement('square')}
                      className="h-9 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] text-xs font-semibold flex items-center justify-start gap-2"
                      title="Inserir Quadrado ajustável"
                    >
                      <Square className="h-4 w-4" />
                      <span>+ Quadrado</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddElement('oblong')}
                      className="h-9 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] text-xs font-semibold flex items-center justify-start gap-2"
                      title="Inserir Oblongo (retângulo de cantos arredondados/elipse alongada)"
                    >
                      <CircleDot className="h-4 w-4" />
                      <span>+ Oblongo</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddElement('barcode')}
                      className="h-9 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] text-xs font-semibold flex items-center justify-start gap-2"
                    >
                      <Barcode className="h-4 w-4" />
                      <span>+ Código de Barras</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddElement('qrcode')}
                      className="h-9 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] text-xs font-semibold flex items-center justify-start gap-2"
                    >
                      <QrCode className="h-4 w-4" />
                      <span>+ QR Code</span>
                    </Button>

                    <label className="h-9 rounded-xl border border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] hover:bg-[#EDF4E9] dark:hover:bg-[#202C1E] text-xs font-semibold flex items-center justify-start gap-2 px-3 cursor-pointer transition-colors shadow-2xs">
                      <ImageIcon className="h-4 w-4" />
                      <span>+ Imagem / Logo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Lista de Elementos Existentes */}
                <div className="pt-2 border-t border-[#F0F5EE] dark:border-[#222B20]">
                  <Label className="text-xs font-bold text-[#6E7A68] dark:text-[#9AAB96] uppercase tracking-wider block mb-2">
                    Itens no Modelo ({elements.length})
                  </Label>
                  {/* Barra de Ações de Multi-Seleção e Agrupamento (Solicitação 4) */}
                  <div className="flex items-center justify-between gap-1.5 mb-2 p-1.5 bg-[#F4F8F2] dark:bg-[#1C241A] rounded-xl border border-[#DCE8D6]">
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleGroupSelected}
                        disabled={selectedElementIds.length < 2}
                        className="h-7 px-2 text-[11px] font-semibold rounded-lg border-[#5B8C51] text-[#2D5A27] dark:text-[#9AD88F] flex items-center gap-1 disabled:opacity-40"
                        title="Agrupar elementos selecionados para mover e manipular juntos"
                      >
                        <Group className="h-3.5 w-3.5" />
                        <span>Agrupar</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleUngroupSelected}
                        disabled={
                          !elements.some(
                            (el) =>
                              (selectedElementIds.includes(el.id) || el.id === selectedElementId) &&
                              el.groupId,
                          )
                        }
                        className="h-7 px-2 text-[11px] font-semibold rounded-lg border-gray-300 text-gray-700 dark:text-gray-300 flex items-center gap-1 disabled:opacity-40"
                        title="Desagrupar elementos selecionados"
                      >
                        <Ungroup className="h-3.5 w-3.5" />
                        <span>Desagrupar</span>
                      </Button>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (selectedElementIds.length === elements.length) {
                            setSelectedElementIds([])
                            setSelectedElementId(null)
                          } else {
                            const allIds = elements.map((e) => e.id)
                            setSelectedElementIds(allIds)
                            if (allIds[0]) setSelectedElementId(allIds[0])
                          }
                        }}
                        className="h-7 px-2 text-[10px] text-[#5B8C51] hover:bg-[#EDF4E9]"
                      >
                        {selectedElementIds.length === elements.length && elements.length > 0
                          ? 'Desmarcar Todos'
                          : 'Selecionar Todos'}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {elements.map((el, idx) => {
                      const isSelected =
                        selectedElementIds.includes(el.id) || el.id === selectedElementId
                      return (
                        <div
                          key={el.id}
                          onClick={(e) => {
                            if (e.shiftKey) {
                              const newSel = selectedElementIds.includes(el.id)
                                ? selectedElementIds.filter((id) => id !== el.id)
                                : [...selectedElementIds, el.id]
                              setSelectedElementIds(newSel)
                              setSelectedElementId(el.id)
                            } else {
                              if (el.groupId) {
                                const members = elements
                                  .filter((i) => i.groupId === el.groupId)
                                  .map((i) => i.id)
                                setSelectedElementIds(members)
                              } else {
                                setSelectedElementIds([el.id])
                              }
                              setSelectedElementId(el.id)
                            }
                          }}
                          className={`p-2 rounded-xl border flex items-center justify-between text-xs cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-[#EDF4E9] dark:bg-[#202C1E] border-[#5B8C51] text-[#22301E] dark:text-[#E2ECE0] font-semibold'
                              : 'bg-[#FAFCF9] dark:bg-[#1A2218] border-[#DCE8D6] dark:border-[#2C3629] text-[#6E7A68] hover:bg-[#F4F8F2]'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="text-[10px] bg-black/5 dark:bg-white/10 px-1.5 py-0.5 rounded">
                              {idx + 1}
                            </span>
                            {el.groupId && (
                              <span
                                className="text-[9px] bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200 px-1 py-0.2 rounded font-bold"
                                title="Agrupado"
                              >
                                GRP
                              </span>
                            )}
                            {el.type === 'text' && <Type className="h-3.5 w-3.5 shrink-0" />}
                            {el.type === 'barcode' && <Barcode className="h-3.5 w-3.5 shrink-0" />}
                            {el.type === 'qrcode' && <QrCode className="h-3.5 w-3.5 shrink-0" />}
                            {el.type === 'image' && <ImageIcon className="h-3.5 w-3.5 shrink-0" />}
                            {el.type === 'rectangle' && (
                              <RectangleHorizontal className="h-3.5 w-3.5 shrink-0" />
                            )}
                            {el.type === 'square' && <Square className="h-3.5 w-3.5 shrink-0" />}
                            {el.type === 'oblong' && <CircleDot className="h-3.5 w-3.5 shrink-0" />}
                            <span className="truncate">
                              {el.content ||
                                (el.type === 'rectangle'
                                  ? 'Retângulo'
                                  : el.type === 'square'
                                    ? 'Quadrado'
                                    : el.type === 'oblong'
                                      ? 'Oblongo'
                                      : `(${el.type})`)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {/* Ordenação de Camadas */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleMoveLayer(el.id, 'down')
                              }}
                              disabled={idx === 0}
                              className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-20 rounded"
                              title="Enviar para trás (fundo)"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleMoveLayer(el.id, 'up')
                              }}
                              disabled={idx === elements.length - 1}
                              className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-20 rounded"
                              title="Trazer para frente (topo)"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDuplicateElement(el)
                              }}
                              className="p-1 text-gray-500 hover:text-black rounded"
                              title="Duplicar"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteElement(el.id)
                              }}
                              className="p-1 text-red-500 hover:text-red-700 rounded"
                              title="Remover"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Editor do Elemento Selecionado */}
                {selectedElement && (
                  <div className="pt-3 border-t border-[#F0F5EE] dark:border-[#222B20] space-y-3 bg-[#FAFDF9] dark:bg-[#182017] p-3 rounded-2xl border border-[#8FB887]/30">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#3F6B37] dark:text-[#9AD88F]">
                        Editar {selectedElement.type.toUpperCase()}
                      </span>
                      <span className="text-[10px] text-gray-500">
                        {selectedElement.width_mm}x{selectedElement.height_mm}mm
                      </span>
                    </div>

                    {/* Conteúdo */}
                    <div>
                      <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                        {selectedElement.type === 'image'
                          ? 'Identificação / Nome da Imagem'
                          : 'Conteúdo / Texto (aceita variáveis)'}
                      </Label>
                      <Input
                        value={selectedElement.content}
                        onChange={(e) => updateSelectedElement({ content: e.target.value })}
                        className="mt-1 h-8 text-xs rounded-lg"
                        placeholder={
                          selectedElement.type === 'image'
                            ? 'Ex.: Arte Base Elgin'
                            : 'Ex.: {descricao} ou Código 1234'
                        }
                      />
                    </div>

                    {/* Opções e Botões rápidos para Imagem (Solicitação 6: cantos arredondados raio 2mm ajustável) */}
                    {selectedElement.type === 'image' && (
                      <div className="space-y-2 pt-1 border-t border-[#8FB887]/20">
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleFitImageToLabel(selectedElement.id)}
                            className="h-7 text-[11px] rounded-lg border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] flex items-center gap-1"
                          >
                            <Maximize2 className="h-3 w-3" />
                            Preencher Etiqueta Toda
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleMoveLayer(selectedElement.id, 'down')}
                            className="h-7 text-[11px] rounded-lg border-gray-300 text-gray-700 dark:text-gray-300 flex items-center gap-1"
                          >
                            <ArrowDown className="h-3 w-3" />
                            Enviar p/ Fundo
                          </Button>
                        </div>

                        {/* Raio dos cantos da imagem (padrão 2mm) */}
                        <div className="flex items-center gap-2">
                          <div className="flex-1">
                            <span className="text-[10px] text-[#6E7A68]">
                              Raio dos Cantos da Imagem (mm)
                            </span>
                            <Input
                              type="number"
                              step="0.5"
                              min="0"
                              value={
                                selectedElement.borderRadius_mm !== undefined
                                  ? selectedElement.borderRadius_mm
                                  : 2
                              }
                              onChange={(e) =>
                                updateSelectedElement({
                                  borderRadius_mm: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="h-8 rounded-lg text-xs"
                            />
                          </div>
                          <div className="pt-4">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => updateSelectedElement({ borderRadius_mm: 2 })}
                              className="h-8 text-[10px] px-2 rounded-lg"
                              title="Redefinir para o padrão de 2 mm"
                            >
                              Padrão (2mm)
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Dimensões em mm */}
                    <div className="grid grid-cols-4 gap-2">
                      <div>
                        <span className="text-[10px] text-[#6E7A68]">Pos X</span>
                        <Input
                          type="number"
                          step="0.5"
                          value={selectedElement.x_mm}
                          onChange={(e) =>
                            updateSelectedElement({ x_mm: Number(e.target.value) || 0 })
                          }
                          className="h-8 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6E7A68]">Pos Y</span>
                        <Input
                          type="number"
                          step="0.5"
                          value={selectedElement.y_mm}
                          onChange={(e) =>
                            updateSelectedElement({ y_mm: Number(e.target.value) || 0 })
                          }
                          className="h-8 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6E7A68]">Larg. mm</span>
                        <Input
                          type="number"
                          step="0.5"
                          value={selectedElement.width_mm}
                          onChange={(e) => {
                            const newW = Number(e.target.value) || 1
                            if (selectedElement.type === 'square') {
                              updateSelectedElement({ width_mm: newW, height_mm: newW })
                            } else {
                              updateSelectedElement({ width_mm: newW })
                            }
                          }}
                          className="h-8 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6E7A68]">Alt. mm</span>
                        <Input
                          type="number"
                          step="0.5"
                          value={selectedElement.height_mm}
                          onChange={(e) => {
                            const newH = Number(e.target.value) || 1
                            if (selectedElement.type === 'square') {
                              updateSelectedElement({ width_mm: newH, height_mm: newH })
                            } else {
                              updateSelectedElement({ height_mm: newH })
                            }
                          }}
                          className="h-8 rounded-lg text-xs"
                        />
                      </div>
                    </div>

                    {/* Opções específicas para FORMAS: Retângulo, Quadrado e Oblongo */}
                    {(selectedElement.type === 'rectangle' ||
                      selectedElement.type === 'square' ||
                      selectedElement.type === 'oblong') && (
                      <div className="space-y-2 pt-2 border-t border-[#8FB887]/20">
                        <span className="text-[10px] font-bold text-[#6E7A68] uppercase tracking-wider block">
                          Propriedades da Forma
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-[10px] text-[#6E7A68]">Raio dos Cantos (mm)</span>
                            <Input
                              type="number"
                              step="0.5"
                              min="0"
                              value={
                                selectedElement.borderRadius_mm !== undefined
                                  ? selectedElement.borderRadius_mm
                                  : selectedElement.type === 'oblong'
                                    ? Math.round(
                                        (Math.min(
                                          selectedElement.width_mm,
                                          selectedElement.height_mm,
                                        ) /
                                          2) *
                                          10,
                                      ) / 10
                                    : 0
                              }
                              onChange={(e) =>
                                updateSelectedElement({
                                  borderRadius_mm: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="h-8 rounded-lg text-xs"
                            />
                          </div>

                          <div>
                            <span className="text-[10px] text-[#6E7A68]">Espessura Borda (mm)</span>
                            <Input
                              type="number"
                              step="0.1"
                              min="0"
                              value={
                                selectedElement.borderWidth_mm !== undefined
                                  ? selectedElement.borderWidth_mm
                                  : 0.5
                              }
                              onChange={(e) =>
                                updateSelectedElement({
                                  borderWidth_mm: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="h-8 rounded-lg text-xs"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-[10px] text-[#6E7A68] block mb-1">
                              Cor da Borda
                            </span>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={
                                  selectedElement.borderColor?.startsWith('#')
                                    ? selectedElement.borderColor
                                    : '#000000'
                                }
                                onChange={(e) =>
                                  updateSelectedElement({ borderColor: e.target.value })
                                }
                                className="h-7 w-7 rounded cursor-pointer border border-gray-300 p-0"
                              />
                              <Input
                                value={selectedElement.borderColor || '#000000'}
                                onChange={(e) =>
                                  updateSelectedElement({ borderColor: e.target.value })
                                }
                                className="h-7 text-[11px] rounded-lg"
                                placeholder="#000000"
                              />
                            </div>
                          </div>

                          <div>
                            <span className="text-[10px] text-[#6E7A68] block mb-1">
                              Preenchimento
                            </span>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={
                                  selectedElement.fillColor &&
                                  selectedElement.fillColor.startsWith('#')
                                    ? selectedElement.fillColor
                                    : '#ffffff'
                                }
                                onChange={(e) =>
                                  updateSelectedElement({ fillColor: e.target.value })
                                }
                                className="h-7 w-7 rounded cursor-pointer border border-gray-300 p-0"
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  updateSelectedElement({
                                    fillColor:
                                      selectedElement.fillColor === 'transparent'
                                        ? '#ffffff'
                                        : 'transparent',
                                  })
                                }
                                className="h-7 text-[10px] px-2 rounded-lg"
                                title="Alternar entre transparente ou cor sólida"
                              >
                                {selectedElement.fillColor === 'transparent'
                                  ? 'Transp. ✓'
                                  : 'Tornar Transp.'}
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Opções específicas para TEXTO */}
                    {selectedElement.type === 'text' && (
                      <div className="space-y-2 pt-2 border-t border-[#8FB887]/20">
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <span className="text-[10px] text-[#6E7A68]">Tam. Fonte</span>
                            <Input
                              type="number"
                              value={selectedElement.fontSize || 10}
                              onChange={(e) =>
                                updateSelectedElement({ fontSize: Number(e.target.value) || 8 })
                              }
                              className="h-8 rounded-lg text-xs"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-[#6E7A68]">Fonte</span>
                            <Select
                              value={selectedElement.fontFamily || 'Arial'}
                              onValueChange={(val: any) =>
                                updateSelectedElement({ fontFamily: val })
                              }
                            >
                              <SelectTrigger className="h-8 text-xs rounded-lg">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Arial">Arial</SelectItem>
                                <SelectItem value="Courier New">Courier</SelectItem>
                                <SelectItem value="Times New Roman">Times</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <span className="text-[10px] text-[#6E7A68]">Alinhar</span>
                            <Select
                              value={selectedElement.textAlign || 'left'}
                              onValueChange={(val: any) =>
                                updateSelectedElement({ textAlign: val })
                              }
                            >
                              <SelectTrigger className="h-8 text-xs rounded-lg">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="left">Esquerda</SelectItem>
                                <SelectItem value="center">Centro</SelectItem>
                                <SelectItem value="right">Direita</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        {/* Botões de Formatação: Negrito, Itálico e Sublinhado */}
                        <div>
                          <span className="text-[10px] text-[#6E7A68] block mb-1">
                            Estilo do Texto
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant={
                                selectedElement.fontWeight === 'bold' ? 'default' : 'outline'
                              }
                              onClick={() =>
                                updateSelectedElement({
                                  fontWeight:
                                    selectedElement.fontWeight === 'bold' ? 'normal' : 'bold',
                                })
                              }
                              className={`h-8 px-2.5 rounded-lg text-xs font-bold ${
                                selectedElement.fontWeight === 'bold'
                                  ? 'bg-[#2D5A27] text-white hover:bg-[#22451D]'
                                  : 'border-[#8FB887] text-[#2D5A27] hover:bg-[#EDF4E9]'
                              }`}
                              title="Negrito"
                            >
                              <Bold className="h-3.5 w-3.5 mr-1" />
                              <span>Negrito</span>
                            </Button>

                            <Button
                              type="button"
                              size="sm"
                              variant={
                                selectedElement.fontStyle === 'italic' ? 'default' : 'outline'
                              }
                              onClick={() =>
                                updateSelectedElement({
                                  fontStyle:
                                    selectedElement.fontStyle === 'italic' ? 'normal' : 'italic',
                                })
                              }
                              className={`h-8 px-2.5 rounded-lg text-xs italic ${
                                selectedElement.fontStyle === 'italic'
                                  ? 'bg-[#2D5A27] text-white hover:bg-[#22451D]'
                                  : 'border-[#8FB887] text-[#2D5A27] hover:bg-[#EDF4E9]'
                              }`}
                              title="Itálico"
                            >
                              <Italic className="h-3.5 w-3.5 mr-1" />
                              <span>Itálico</span>
                            </Button>

                            <Button
                              type="button"
                              size="sm"
                              variant={
                                selectedElement.textDecoration === 'underline'
                                  ? 'default'
                                  : 'outline'
                              }
                              onClick={() =>
                                updateSelectedElement({
                                  textDecoration:
                                    selectedElement.textDecoration === 'underline'
                                      ? 'none'
                                      : 'underline',
                                })
                              }
                              className={`h-8 px-2.5 rounded-lg text-xs underline ${
                                selectedElement.textDecoration === 'underline'
                                  ? 'bg-[#2D5A27] text-white hover:bg-[#22451D]'
                                  : 'border-[#8FB887] text-[#2D5A27] hover:bg-[#EDF4E9]'
                              }`}
                              title="Sublinhado"
                            >
                              <Underline className="h-3.5 w-3.5 mr-1" />
                              <span>Sublinhado</span>
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Opções específicas para BARCODE (Solicitação 2: adequar o código de barra dentro do banner/canvas) */}
                    {selectedElement.type === 'barcode' && (
                      <div className="space-y-2 pt-2 border-t border-[#8FB887]/20">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-[10px] text-[#6E7A68]">Padrão Código</span>
                            <Select
                              value={selectedElement.barcodeFormat || 'CODE128'}
                              onValueChange={(val: any) =>
                                updateSelectedElement({ barcodeFormat: val })
                              }
                            >
                              <SelectTrigger className="h-8 text-xs rounded-lg">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="CODE128">Code 128 (Padrão)</SelectItem>
                                <SelectItem value="EAN13">EAN-13 (Comércio)</SelectItem>
                                <SelectItem value="CODE39">CODE 39</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <span className="text-[10px] text-[#6E7A68]">Mostrar Dígitos</span>
                            <Select
                              value={selectedElement.displayValue !== false ? 'true' : 'false'}
                              onValueChange={(val) =>
                                updateSelectedElement({ displayValue: val === 'true' })
                              }
                            >
                              <SelectTrigger className="h-8 text-xs rounded-lg">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="true">Sim</SelectItem>
                                <SelectItem value="false">Não</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        {/* Botão de ajuste rápido para conter estritamente dentro da etiqueta/banner */}
                        <div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const maxW = Math.max(10, config.width_mm - 4)
                              const targetW = Math.min(selectedElement.width_mm, maxW)
                              const targetH = Math.min(
                                selectedElement.height_mm,
                                Math.max(6, config.height_mm - 4),
                              )
                              const targetX = Math.max(
                                2,
                                Math.min(selectedElement.x_mm, config.width_mm - targetW - 2),
                              )
                              const targetY = Math.max(
                                2,
                                Math.min(selectedElement.y_mm, config.height_mm - targetH - 2),
                              )
                              updateSelectedElement({
                                width_mm: targetW,
                                height_mm: targetH,
                                x_mm: targetX,
                                y_mm: targetY,
                              })
                              toast({
                                title: 'Código de barras ajustado!',
                                description:
                                  'O código de barras foi ajustado para caber perfeitamente dentro da etiqueta.',
                              })
                            }}
                            className="h-7 text-[11px] w-full rounded-lg border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F]"
                          >
                            Enquadrar dentro do Banner
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </TabsContent>

              {/* ABA 2: TAMANHO & PAPEL */}
              <TabsContent value="tamanho" className="space-y-4">
                {/* Presets Rápidos + Criar Novo Tamanho (Solicitação 5) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-xs font-bold text-[#6E7A68] dark:text-[#9AAB96] uppercase tracking-wider">
                      Tamanhos Predefinidos (Presets)
                    </Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setNewPresetName(`${config.width_mm} x ${config.height_mm} mm`)
                        setNewPresetWidth(config.width_mm)
                        setNewPresetHeight(config.height_mm)
                        setIsNewPresetDialogOpen(true)
                      }}
                      className="h-7 px-2 text-[11px] font-semibold rounded-lg border-[#5B8C51] text-[#2D5A27] dark:text-[#9AD88F] flex items-center gap-1"
                      title="Criar e salvar um novo tamanho de etiqueta"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      <span>+ Criar Novo Tamanho</span>
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {allPresets.map((p, idx) => {
                      const isSelected =
                        config.width_mm === p.width && config.height_mm === p.height
                      const isSystemDefault =
                        systemDefaultSize.width === p.width && systemDefaultSize.height === p.height
                      return (
                        <div
                          key={p.id || `${p.label}_${idx}`}
                          onClick={() => handleApplyPreset(p.width, p.height)}
                          className={`p-2 rounded-xl text-left text-xs border transition-all cursor-pointer relative group ${
                            isSelected
                              ? 'bg-[#EDF4E9] dark:bg-[#202C1E] border-[#5B8C51] text-[#3F6B37] dark:text-[#9AD88F] font-bold shadow-2xs'
                              : 'bg-white dark:bg-[#1A2218] border-[#DCE8D6] dark:border-[#2C3629] text-[#22301E] dark:text-[#D4DFD2] hover:bg-[#F4F8F2]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 pr-4">
                            <span className="truncate">{p.label}</span>
                            {isSystemDefault && (
                              <span className="text-[9px] bg-[#2D5A27] text-white px-1.5 py-0.2 rounded-md font-bold shrink-0">
                                Padrão
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] opacity-70 mt-0.5">
                            {p.width} x {p.height} mm {p.isCustom && '(Meu Tamanho)'}
                          </div>
                          <div className="flex items-center gap-1 mt-1 pt-1 border-t border-black/5 dark:border-white/5">
                            {!isSystemDefault ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleSetSizeAsSystemDefault(p.width, p.height, p.label)
                                }}
                                className="text-[10px] text-[#2D5A27] hover:underline font-semibold"
                                title="Tornar este tamanho o padrão pré-selecionado no sistema"
                              >
                                Tornar Padrão
                              </button>
                            ) : (
                              <span className="text-[10px] text-[#2D5A27] font-semibold">
                                ✓ Padrão Ativo
                              </span>
                            )}
                          </div>
                          {defaultPresetKey(p) !== NON_DELETABLE_PRESET_KEY && (
                            <button
                              type="button"
                              onClick={(e) => handleDeletePreset(p, e)}
                              className="absolute top-1.5 right-1.5 p-1 text-red-400 hover:text-red-700 opacity-60 group-hover:opacity-100 transition-opacity"
                              title="Excluir este tamanho dos presets"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Campos Manuais de Largura e Altura */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#F0F5EE] dark:border-[#222B20]">
                  <div>
                    <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      Largura (mm)
                    </Label>
                    <Input
                      type="number"
                      min={10}
                      max={300}
                      value={config.width_mm}
                      onChange={(e) =>
                        setConfig({ ...config, width_mm: Number(e.target.value) || 10 })
                      }
                      className="mt-1 h-9 rounded-xl text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      Altura (mm)
                    </Label>
                    <Input
                      type="number"
                      min={10}
                      max={400}
                      value={config.height_mm}
                      onChange={(e) =>
                        setConfig({ ...config, height_mm: Number(e.target.value) || 10 })
                      }
                      className="mt-1 h-9 rounded-xl text-xs font-semibold"
                    />
                  </div>
                </div>

                {/* Margens (mm) */}
                <div className="pt-2 border-t border-[#F0F5EE] dark:border-[#222B20]">
                  <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0] block mb-1.5">
                    Margens da Etiqueta (mm)
                  </Label>
                  <div className="grid grid-cols-4 gap-2">
                    <div>
                      <span className="text-[10px] text-[#6E7A68]">Topo</span>
                      <Input
                        type="number"
                        min={0}
                        max={30}
                        value={config.marginTop_mm}
                        onChange={(e) =>
                          setConfig({ ...config, marginTop_mm: Number(e.target.value) || 0 })
                        }
                        className="h-8 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-[#6E7A68]">Base</span>
                      <Input
                        type="number"
                        min={0}
                        max={30}
                        value={config.marginBottom_mm}
                        onChange={(e) =>
                          setConfig({ ...config, marginBottom_mm: Number(e.target.value) || 0 })
                        }
                        className="h-8 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-[#6E7A68]">Esq.</span>
                      <Input
                        type="number"
                        min={0}
                        max={30}
                        value={config.marginLeft_mm}
                        onChange={(e) =>
                          setConfig({ ...config, marginLeft_mm: Number(e.target.value) || 0 })
                        }
                        className="h-8 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-[#6E7A68]">Dir.</span>
                      <Input
                        type="number"
                        min={0}
                        max={30}
                        value={config.marginRight_mm}
                        onChange={(e) =>
                          setConfig({ ...config, marginRight_mm: Number(e.target.value) || 0 })
                        }
                        className="h-8 rounded-lg text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Orientação (Vertical/Horizontal) e Quantidade de Cópias (Solicitação 7) */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#F0F5EE] dark:border-[#222B20]">
                  <div>
                    <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      Orientação de Impressão
                    </Label>
                    <Select
                      value={
                        config.orientation || (config.rotation === 90 ? 'portrait' : 'landscape')
                      }
                      onValueChange={(val: 'landscape' | 'portrait') =>
                        setConfig({
                          ...config,
                          // 0.0.702: orientação é só seleção persistida — não
                          // gira mais a imagem (LabelPrintSheet rotate90:false)
                          orientation: val,
                          rotation: 0,
                        })
                      }
                    >
                      <SelectTrigger className="mt-1 h-9 rounded-xl text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="landscape">Horizontal (Paisagem)</SelectItem>
                        <SelectItem value="portrait">Vertical (Retrato)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      Quantidade de Cópias
                    </Label>
                    <Input
                      type="number"
                      min={1}
                      max={500}
                      value={config.copies}
                      onChange={(e) =>
                        setConfig({ ...config, copies: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="mt-1 h-9 rounded-xl text-xs font-semibold"
                    />
                  </div>
                </div>
              </TabsContent>

              {/* ABA 3: VARIÁVEIS */}
              <TabsContent value="variaveis" className="space-y-3">
                <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
                  Insira as tags abaixo em qualquer campo de texto, código de barra ou QR Code. Ao
                  imprimir ou puxar dados de uma OS/Produto, elas são substituídas automaticamente
                  pelos valores reais:
                </p>

                {/* Botão de atalho rápido para inserir elemento com a variável Data */}
                <div className="p-2.5 rounded-xl bg-[#F4F8F2] dark:bg-[#1A2318] border border-[#8FB887]/40 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-[#2D5A27] dark:text-[#9AD88F] flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#5B8C51]" />
                      Variável de Data
                    </span>
                    <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                      Insere na etiqueta um campo de texto com a tag {'{data}'}.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        const newId = `el_${Date.now()}`
                        const marginL = Math.max(0, config.marginLeft_mm || 0)
                        const marginR = Math.max(0, config.marginRight_mm || 0)
                        const marginT = Math.max(0, config.marginTop_mm || 0)
                        const usableW = Math.max(10, config.width_mm - marginL - marginR)
                        const w = Math.min(45, Math.max(10, usableW - 4))
                        const h = 5.5
                        const newEl: LabelElement = {
                          id: newId,
                          type: 'text',
                          x_mm: Math.max(0, Math.min(marginL + 2, config.width_mm - w)),
                          y_mm: Math.max(0, Math.min(marginT + 2, config.height_mm - h)),
                          width_mm: w,
                          height_mm: h,
                          content: 'Data: {data}',
                          fontSize: 8,
                          fontFamily: 'Arial',
                          fontWeight: 'normal',
                          fontStyle: 'normal',
                          textAlign: 'left',
                        }
                        setElements((prev) => [...prev, newEl])
                        setSelectedElementId(newId)
                        toast({
                          title: 'Campo de data adicionado!',
                          description: 'Elemento com a tag {data} inserido na etiqueta.',
                        })
                      }}
                      className="h-8 px-2.5 rounded-lg bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shrink-0 flex items-center gap-1 shadow-2xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>+ Data</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const newId = `el_${Date.now()}`
                        const newEl: LabelElement = {
                          id: newId,
                          type: 'text',
                          x_mm: 2,
                          y_mm: 43,
                          width_mm: 94,
                          height_mm: 4,
                          content: 'WhatsApp: {whatsapp} | {endereco}',
                          fontSize: 7.5,
                          fontFamily: 'Arial',
                          fontWeight: 'normal',
                          textAlign: 'center',
                        }
                        setElements((prev) => [...prev, newEl])
                        setSelectedElementId(newId)
                        toast({
                          title: 'Endereço e WhatsApp adicionados!',
                          description: 'Elemento com endereço e contato inserido.',
                        })
                      }}
                      className="h-8 px-2.5 rounded-lg border-[#5B8C51] text-[#2D5A27] text-xs font-semibold shrink-0 flex items-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>+ Contato</span>
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{os_numero}'}
                    </Label>
                    <Input
                      value={variables.os_numero || ''}
                      onChange={(e) => setVariables({ ...variables, os_numero: e.target.value })}
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{cliente}'}
                    </Label>
                    <Input
                      value={variables.cliente || ''}
                      onChange={(e) => setVariables({ ...variables, cliente: e.target.value })}
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{data}'} (Emissão da OS)
                    </Label>
                    <Input
                      value={variables.data || ''}
                      onChange={(e) => setVariables({ ...variables, data: e.target.value })}
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{vendedor}'}
                    </Label>
                    <Input
                      value={variables.vendedor || ''}
                      onChange={(e) => setVariables({ ...variables, vendedor: e.target.value })}
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{proposta}'}
                    </Label>
                    <Input
                      value={variables.proposta || ''}
                      onChange={(e) => setVariables({ ...variables, proposta: e.target.value })}
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{oc}'} (Ordem de Compra/PC)
                    </Label>
                    <Input
                      value={variables.oc || ''}
                      onChange={(e) => setVariables({ ...variables, oc: e.target.value })}
                      placeholder="Em branco se não houver"
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{codigo}'} (Código da Peça)
                    </Label>
                    <Input
                      value={variables.codigo || ''}
                      onChange={(e) => setVariables({ ...variables, codigo: e.target.value })}
                      placeholder="Em branco se não houver"
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{qt_pecas}'} (Quantidade Total)
                    </Label>
                    <Input
                      value={variables.qt_pecas || ''}
                      onChange={(e) => setVariables({ ...variables, qt_pecas: e.target.value })}
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{descricao_peca}'} (Descrição da Peça)
                    </Label>
                    <Input
                      value={variables.descricao_peca || ''}
                      onChange={(e) =>
                        setVariables({ ...variables, descricao_peca: e.target.value })
                      }
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{campo_1}'} (Editável Opcional)
                    </Label>
                    <Input
                      value={variables.campo_1 || ''}
                      onChange={(e) => setVariables({ ...variables, campo_1: e.target.value })}
                      placeholder="Valor livre para o Campo 1"
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{campo_2}'} (Editável Opcional)
                    </Label>
                    <Input
                      value={variables.campo_2 || ''}
                      onChange={(e) => setVariables({ ...variables, campo_2: e.target.value })}
                      placeholder="Valor livre para o Campo 2"
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{campo_3}'} (Editável Opcional)
                    </Label>
                    <Input
                      value={variables.campo_3 || ''}
                      onChange={(e) => setVariables({ ...variables, campo_3: e.target.value })}
                      placeholder="Valor livre para o Campo 3"
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{campo_extra_1}'} — Campo Extra 1
                    </Label>
                    <Input
                      value={variables.campo_extra_1 || ''}
                      onChange={(e) =>
                        setVariables({ ...variables, campo_extra_1: e.target.value })
                      }
                      placeholder="Insira via '+ Campo Extra' ou preencha aqui"
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{campo_extra_2}'} — Campo Extra 2
                    </Label>
                    <Input
                      value={variables.campo_extra_2 || ''}
                      onChange={(e) =>
                        setVariables({ ...variables, campo_extra_2: e.target.value })
                      }
                      placeholder="Insira via '+ Campo Extra' ou preencha aqui"
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{sequencial}'} (Número Sequencial 1, 2, 3...)
                    </Label>
                    <Input
                      value={variables.sequencial || '1'}
                      onChange={(e) => setVariables({ ...variables, sequencial: e.target.value })}
                      placeholder="Ex.: 1"
                      className="mt-1 h-8 text-xs rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{sequencial_total}'} (Sequencial com Total, ex: 1/10)
                    </Label>
                    <Input
                      value={variables.sequencial_total || '1/10'}
                      onChange={(e) =>
                        setVariables({ ...variables, sequencial_total: e.target.value })
                      }
                      placeholder="Ex.: 1/10"
                      className="mt-1 h-8 text-xs rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{endereco}'} (Endereço da Empresa / Obra)
                    </Label>
                    <Input
                      value={variables.endereco || ''}
                      onChange={(e) =>
                        setVariables({
                          ...variables,
                          endereco: e.target.value,
                          endereco_obra: e.target.value,
                          rua: e.target.value,
                        })
                      }
                      placeholder="Ex.: Rua Maba, 381 - Parada de Lucas"
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{whatsapp}'} (WhatsApp / Contato)
                    </Label>
                    <Input
                      value={variables.whatsapp || ''}
                      onChange={(e) =>
                        setVariables({
                          ...variables,
                          whatsapp: e.target.value,
                          whats: e.target.value,
                          zap: e.target.value,
                        })
                      }
                      placeholder="Ex.: (21) 97993-0116"
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleOpenOsModal}
                    className="h-9 rounded-xl border-[#5B8C51] text-[#2D5A27] text-xs font-semibold"
                  >
                    <ClipboardList className="h-4 w-4 mr-1.5 text-[#5B8C51]" /> Carregar OS
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsProductModalOpen(true)}
                    className="h-9 rounded-xl border-[#8FB887] text-[#3F6B37] text-xs font-semibold"
                  >
                    <Package className="h-4 w-4 mr-1.5" /> Puxar de Produto
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>

        {/* Painel Direito: Canvas de Pré-Visualização Interativo (7 Colunas) */}
        <div className="xl:col-span-7 space-y-4 min-w-0 w-full">
          <div className="bg-white dark:bg-[#161D15] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-2xs space-y-3 w-full max-w-full min-w-0">
            {/* Barra Superior do Canvas: Dimensão Atual + Zoom */}
            <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[#F0F5EE] dark:border-[#222B20]">
              <div className="flex items-center gap-2">
                <span className="font-serif italic font-bold text-base text-[#22301E] dark:text-[#E2ECE0]">
                  Pré-visualização da Etiqueta
                </span>
                <span className="text-xs bg-[#EDF4E9] dark:bg-[#202C1E] text-[#3F6B37] dark:text-[#9AD88F] px-2 py-0.5 rounded-full font-semibold border border-[#8FB887]/30">
                  {config.width_mm} × {config.height_mm} mm
                </span>
              </div>

              {/* Controle de Zoom Ajustável com Slider e Botões (Solicitação 8) */}
              <div className="flex items-center gap-2 text-xs bg-[#F4F8F2] dark:bg-[#1C241A] px-2.5 py-1 rounded-xl border border-[#DCE8D6]">
                <span className="text-[#6E7A68] font-medium">Zoom:</span>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewZoom((z) => Math.max(1.5, Math.round((z - 0.5) * 10) / 10))
                  }
                  className="h-6 w-6 flex items-center justify-center bg-white dark:bg-gray-800 hover:bg-gray-200 rounded font-bold border border-gray-300"
                  title="Diminuir Zoom"
                >
                  -
                </button>
                <input
                  type="range"
                  min="1.5"
                  max="8.0"
                  step="0.25"
                  value={previewZoom}
                  onChange={(e) => setPreviewZoom(Number(e.target.value))}
                  className="w-20 accent-[#5B8C51] cursor-pointer"
                  title="Ajustar zoom do canvas"
                />
                <button
                  type="button"
                  onClick={() =>
                    setPreviewZoom((z) => Math.min(8, Math.round((z + 0.5) * 10) / 10))
                  }
                  className="h-6 w-6 flex items-center justify-center bg-white dark:bg-gray-800 hover:bg-gray-200 rounded font-bold border border-gray-300"
                  title="Aumentar Zoom"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewZoom(4.0)}
                  className="px-1.5 py-0.5 text-[10px] bg-white dark:bg-gray-800 hover:bg-gray-100 rounded border border-gray-300 text-[#5B8C51] font-semibold"
                  title="Restaurar zoom padrão (100%)"
                >
                  {Math.round((previewZoom / 3.78) * 100)}%
                </button>
              </div>
            </div>

            <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
              💡 <strong>Arraste os elementos</strong> dentro da área pontilhada para
              reposicioná-los visualmente na etiqueta.
            </p>

            {/* Container Centralizado com Scroll se o tamanho for grande */}
            <div className="overflow-x-hidden overflow-y-auto p-6 bg-[#EBF0E8] dark:bg-[#0F140E] rounded-2xl flex items-center justify-center min-h-[380px] max-w-full">
              {/* O CANVAS DA ETIQUETA */}
              <div
                ref={canvasRef}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                style={{
                  width: `${config.width_mm * previewZoom}px`,
                  height: `${config.height_mm * previewZoom}px`,
                  backgroundColor: '#ffffff',
                  boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
                  position: 'relative',
                  outline: '2px dashed #5B8C51',
                  outlineOffset: '2px',
                  userSelect: 'none',
                  boxSizing: 'border-box',
                  overflow: 'hidden',
                }}
              >
                {/* Margens visuais sutis */}
                <div
                  style={{
                    position: 'absolute',
                    top: `${config.marginTop_mm * previewZoom}px`,
                    left: `${config.marginLeft_mm * previewZoom}px`,
                    right: `${config.marginRight_mm * previewZoom}px`,
                    bottom: `${config.marginBottom_mm * previewZoom}px`,
                    border: '1px dotted rgba(91,140,81,0.25)',
                    pointerEvents: 'none',
                  }}
                />

                {/* SNAP GUIDES: Linhas-guia imaginárias dinâmicas de alinhamento e centralização (Solicitação 3) */}
                {activeGuideX !== null && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${activeGuideX * previewZoom}px`,
                      top: 0,
                      bottom: 0,
                      width: '1px',
                      borderLeft: '1.5px dashed #E11D48',
                      pointerEvents: 'none',
                      zIndex: 50,
                    }}
                  />
                )}
                {activeGuideY !== null && (
                  <div
                    style={{
                      position: 'absolute',
                      top: `${activeGuideY * previewZoom}px`,
                      left: 0,
                      right: 0,
                      height: '1px',
                      borderTop: '1.5px dashed #E11D48',
                      pointerEvents: 'none',
                      zIndex: 50,
                    }}
                  />
                )}

                {/* Renderização de cada elemento no canvas — 0.0.705 usa os
                    elementos DERIVADOS (com as linhas de dados da OS quando
                    variables.os_numero está preenchido), não o estado bruto. */}
                {elementsWithOsData.map((el) => {
                  const isSelected =
                    selectedElementIds.includes(el.id) || el.id === selectedElementId
                  const xPx = el.x_mm * previewZoom
                  const yPx = el.y_mm * previewZoom
                  const widthPx = el.width_mm * previewZoom
                  const heightPx = el.height_mm * previewZoom

                  return (
                    <div
                      key={el.id}
                      onMouseDown={(e) => handleMouseDown(e, el)}
                      style={{
                        position: 'absolute',
                        left: `${xPx}px`,
                        top: `${yPx}px`,
                        width: `${widthPx}px`,
                        height: `${heightPx}px`,
                        cursor: 'move',
                        outline: isSelected ? '2px solid #5B8C51' : '1px dashed transparent',
                        backgroundColor: isSelected ? 'rgba(91,140,81,0.06)' : 'transparent',
                        boxSizing: 'border-box',
                      }}
                      className="group hover:outline-gray-400"
                    >
                      <LabelElementRenderer
                        element={el}
                        variables={variables}
                        scale={previewZoom}
                        isPreview={true}
                        key={`${el.id}|${variables.os_numero || ''}|${variables.cliente || ''}|${variables.data || ''}|${variables.proposta || ''}|${variables.descricao_peca || ''}`}
                      />
                      {/* Alça interativa de redimensionamento no canto inferior direito quando selecionado */}
                      {isSelected && (
                        <div
                          onMouseDown={(e) => handleResizeHandleMouseDown(e, el)}
                          style={{
                            position: 'absolute',
                            right: -5,
                            bottom: -5,
                            width: 10,
                            height: 10,
                            backgroundColor: '#2D5A27',
                            border: '1.5px solid #ffffff',
                            borderRadius: '2px',
                            cursor: 'se-resize',
                            zIndex: 10,
                          }}
                          title="Arrastar para redimensionar"
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Rodapé com atalhos de impressão */}
            <div className="flex items-center justify-between pt-2 flex-wrap gap-2">
              <span className="text-xs text-[#6E7A68]">
                Etiquetas no lote: <strong>{config.copies || 1}</strong>
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  onClick={handlePrint}
                  disabled={isPrintingDirect}
                  className="h-10 px-5 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-xs flex items-center gap-2"
                >
                  {isPrintingDirect ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Printer className="h-4 w-4" />
                  )}
                  <span>{isPrintingDirect ? 'Preparando impressão...' : 'Imprimir'}</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL 1: SALVAR / CARREGAR MODELOS (TEMPLATES) */}
      <Dialog open={isTemplateModalOpen} onOpenChange={setIsTemplateModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-[min(40rem,calc(100vw-2rem))] max-h-[90vh] overflow-y-auto overflow-x-hidden min-w-0 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl">
              Modelos de Etiquetas Salvos
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Gerencie seus modelos de etiqueta salvos no sistema.
            </DialogDescription>
          </DialogHeader>

          {/* Salvar modelo atual com destinação Geral / Financeiro / Vendas/Produção */}
          <div className="space-y-2.5 p-3 rounded-xl bg-[#FAFCF9] border border-[#DCE8D6]">
            <div className="flex items-center justify-between flex-wrap gap-1">
              <Label className="text-xs font-semibold">Salvar Configuração Atual Como Modelo</Label>
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => setTemplateDestinationInput('geral')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                    templateDestinationInput === 'geral'
                      ? 'bg-[#2D5A27] text-white border-[#2D5A27]'
                      : 'bg-white text-gray-600 border-gray-300'
                  }`}
                >
                  Geral
                </button>
                <button
                  type="button"
                  onClick={() => setTemplateDestinationInput('financeiro')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                    templateDestinationInput === 'financeiro'
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'bg-white text-amber-700 border-amber-300'
                  }`}
                >
                  Financeiro
                </button>
                <button
                  type="button"
                  onClick={() => setTemplateDestinationInput('vendas_producao')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                    templateDestinationInput === 'vendas_producao'
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-blue-700 border-blue-300'
                  }`}
                >
                  Vendas/Produção
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <Input
                placeholder="Ex.: Etiqueta Elgin 50x25 Produtos"
                value={templateNameInput}
                onChange={(e) => setTemplateNameInput(e.target.value)}
                className="h-9 text-xs rounded-xl flex-1 min-w-0"
              />
              <Button
                type="button"
                onClick={() => handleSaveTemplate()}
                disabled={savingTemplate}
                className={`h-9 px-4 rounded-xl text-white text-xs font-semibold shrink-0 ${
                  templateDestinationInput === 'financeiro'
                    ? 'bg-amber-700 hover:bg-amber-800'
                    : templateDestinationInput === 'vendas_producao'
                      ? 'bg-blue-700 hover:bg-blue-800'
                      : 'bg-[#5B8C51] hover:bg-[#3F6B37]'
                }`}
              >
                {savingTemplate ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-1" />
                )}
                {templateDestinationInput === 'financeiro'
                  ? 'Salvar Financeiro'
                  : templateDestinationInput === 'vendas_producao'
                    ? 'Salvar Vendas/Prod.'
                    : 'Salvar'}
              </Button>
            </div>
          </div>

          {/* Filtro de Abas dos Modelos: Todos / Geral / Financeiro / Vendas/Produção */}
          <div className="flex items-center justify-between pt-2 flex-wrap gap-1">
            <Label className="text-xs font-bold text-[#6E7A68] uppercase">
              Modelos Existentes ({templates.length})
            </Label>
            <div className="flex items-center gap-1 text-[11px] flex-wrap">
              <button
                type="button"
                onClick={() => setFilterTemplateTab('todos')}
                className={`px-2 py-0.5 rounded-lg font-semibold ${
                  filterTemplateTab === 'todos'
                    ? 'bg-[#EDF4E9] text-[#2D5A27]'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setFilterTemplateTab('geral')}
                className={`px-2 py-0.5 rounded-lg font-semibold ${
                  filterTemplateTab === 'geral'
                    ? 'bg-[#EDF4E9] text-[#2D5A27]'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Geral
              </button>
              <button
                type="button"
                onClick={() => setFilterTemplateTab('financeiro')}
                className={`px-2 py-0.5 rounded-lg font-semibold ${
                  filterTemplateTab === 'financeiro'
                    ? 'bg-amber-100 text-amber-800 font-bold'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Financeiro
              </button>
              <button
                type="button"
                onClick={() => setFilterTemplateTab('vendas_producao')}
                className={`px-2 py-0.5 rounded-lg font-semibold ${
                  filterTemplateTab === 'vendas_producao'
                    ? 'bg-blue-100 text-blue-800 font-bold'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Vendas/Produção
              </button>
            </div>
          </div>

          {/* Lista de Modelos Filtrada */}
          <div className="space-y-2">
            {loadingTemplates ? (
              <div className="text-center py-6 text-xs text-gray-500">
                <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-[#5B8C51]" />
                Carregando modelos...
              </div>
            ) : templates.length === 0 ? (
              <div className="text-center py-6 text-xs text-gray-500">
                Nenhum modelo cadastrado ainda. Salve o primeiro acima!
              </div>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {templates
                  .filter((tpl) => {
                    if (filterTemplateTab === 'todos') return true
                    const dest = tpl.destination || 'geral'
                    return dest === filterTemplateTab
                  })
                  .map((tpl) => {
                    const dest = tpl.destination || 'geral'
                    const isDefault = defaultTemplatesByDest[dest] === tpl.id
                    return (
                      <div
                        key={tpl.id}
                        className={`p-2.5 rounded-xl border transition-colors flex flex-wrap items-center justify-between gap-2 text-xs min-w-0 max-w-full ${
                          isDefault
                            ? 'border-[#5B8C51] bg-[#F4F8F2]'
                            : 'border-[#DCE8D6] bg-white hover:bg-[#F4F8F2]'
                        }`}
                      >
                        <div className="min-w-0 pr-2 flex-1 basis-48">
                          <div className="font-semibold text-[#22301E] flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="truncate">{tpl.name}</span>
                            {isDefault && (
                              <span className="text-[9px] bg-[#2D5A27] text-white px-1.5 py-0.2 rounded-md font-bold shrink-0">
                                Padrão
                              </span>
                            )}
                            {tpl.destination === 'financeiro' && (
                              <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-bold shrink-0">
                                Financeiro
                              </span>
                            )}
                            {tpl.destination === 'vendas_producao' && (
                              <span className="text-[9px] bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded font-bold shrink-0">
                                OS
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[#6E7A68] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 min-w-0">
                            <span className="whitespace-nowrap">
                              {tpl.width_mm}x{tpl.height_mm} mm ·{' '}
                              {Array.isArray(tpl.elements) ? tpl.elements.length : 0} elementos
                            </span>
                            {!isDefault ? (
                              <button
                                type="button"
                                onClick={(e) => handleSetTemplateAsDefault(tpl, e)}
                                className="text-[10px] text-[#2D5A27] hover:underline font-semibold whitespace-nowrap"
                                title={`Definir como modelo padrão para ${
                                  dest === 'vendas_producao'
                                    ? 'OS'
                                    : dest === 'financeiro'
                                      ? 'Financeiro'
                                      : 'Geral'
                                }`}
                              >
                                Tornar Padrão
                              </button>
                            ) : (
                              <span className="text-[10px] text-[#2D5A27] font-semibold whitespace-nowrap">
                                ✓ Modelo Padrão ({dest === 'vendas_producao' ? 'OS' : dest})
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleLoadTemplate(tpl)}
                            className="h-7 px-2.5 text-xs rounded-lg text-[#3F6B37] border-[#8FB887] whitespace-nowrap"
                          >
                            Carregar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDuplicateTemplate(tpl)}
                            className="h-7 px-2 text-xs rounded-lg text-gray-600 hover:text-[#2D5A27] hover:bg-[#EDF4E9] whitespace-nowrap"
                            title="Duplicar como variação"
                          >
                            <Copy className="h-3.5 w-3.5 mr-1" />
                            <span className="text-[11px]">Variação</span>
                          </Button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTemplate(tpl.id, tpl.name)}
                            className="p-1.5 text-red-500 hover:text-red-700 rounded-lg"
                            title="Excluir Modelo"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
              </div>
            )}
          </div>

          <DialogFooter className="flex flex-row items-center justify-end sm:justify-end w-full pt-2 border-t border-[#F0F5EE] dark:border-[#222B20]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsTemplateModalOpen(false)}
              className="rounded-xl text-xs"
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL 2: VINCULAR COM DADOS DO SISTEMA (PRODUTOS / CLIENTES) */}
      <Dialog open={isProductModalOpen} onOpenChange={setIsProductModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:w-[calc(100vw-3rem)] lg:w-[calc(100vw-16rem)] max-w-md overflow-x-hidden min-w-0 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl">
              Vincular com Produto Cadastrado
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Selecione um item da base de corte e dobra para preencher automaticamente as variáveis
              {'{codigo}'}, {'{descricao}'} e {'{preco}'}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs font-semibold text-[#22301E]">
                Selecionar Produto/Serviço
              </Label>
              <Select value={selectedItemForBind} onValueChange={setSelectedItemForBind}>
                <SelectTrigger className="mt-1 h-10 rounded-xl text-xs font-semibold">
                  <SelectValue placeholder="Escolha um produto..." />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {itemsList.map((item) => (
                    <SelectItem key={item.id} value={item.id} className="text-xs">
                      {item.name} {item.price ? `— R$ ${item.price.toFixed(2)}` : ''} (
                      {item.unit || 'un'})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#22301E]">
                Selecionar Cliente (Opcional para {'{cliente}'})
              </Label>
              <Select value={selectedClientForBind} onValueChange={setSelectedClientForBind}>
                <SelectTrigger className="mt-1 h-10 rounded-xl text-xs font-semibold">
                  <SelectValue placeholder="Escolha um cliente (opcional)..." />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {clientsList.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsProductModalOpen(false)}
              className="rounded-xl text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleApplyProductBind}
              className="rounded-xl text-xs bg-[#5B8C51] hover:bg-[#3F6B37] text-white"
            >
              Aplicar Dados
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL 3: CRIAR NOVO TAMANHO DE ETIQUETA (PRESET CUSTOMIZADO) */}
      <Dialog open={isNewPresetDialogOpen} onOpenChange={setIsNewPresetDialogOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:w-[calc(100vw-3rem)] lg:w-[calc(100vw-16rem)] max-w-sm overflow-x-hidden min-w-0 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-lg">
              Novo Tamanho de Etiqueta
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Crie e salve um novo tamanho personalizado que ficará salvo para suas próximas
              impressões.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs font-semibold text-[#22301E]">Nome do Tamanho</Label>
              <Input
                placeholder="Ex.: 100 x 50 mm (OS MRT)"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                className="mt-1 h-9 text-xs rounded-xl"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-[#22301E]">Largura (mm)</Label>
                <Input
                  type="number"
                  min={10}
                  max={300}
                  value={newPresetWidth}
                  onChange={(e) => setNewPresetWidth(Number(e.target.value) || 0)}
                  className="mt-1 h-9 text-xs rounded-xl"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold text-[#22301E]">Altura (mm)</Label>
                <Input
                  type="number"
                  min={10}
                  max={400}
                  value={newPresetHeight}
                  onChange={(e) => setNewPresetHeight(Number(e.target.value) || 0)}
                  className="mt-1 h-9 text-xs rounded-xl"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-[#DCE8D6]">
              <input
                type="checkbox"
                id="presetSetAsDefault"
                checked={newPresetSetAsDefault}
                onChange={(e) => setNewPresetSetAsDefault(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-[#5B8C51] focus:ring-[#5B8C51]"
              />
              <label
                htmlFor="presetSetAsDefault"
                className="text-xs font-semibold text-[#22301E] cursor-pointer"
              >
                Definir este tamanho como <strong>padrão do sistema</strong>
              </label>
            </div>
          </div>

          <DialogFooter className="flex flex-row items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsNewPresetDialogOpen(false)}
              className="rounded-xl text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleCreateCustomPreset}
              className="rounded-xl text-xs bg-[#5B8C51] hover:bg-[#3F6B37] text-white"
            >
              Salvar Tamanho
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL 4: CALIBRAÇÃO GUIADA POR RÉGUA (ELGIN L42 PRO) */}
      <Dialog open={isCalibrationModalOpen} onOpenChange={setIsCalibrationModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:w-[calc(100vw-3rem)] lg:w-[calc(100vw-16rem)] sm:max-w-2xl lg:max-w-3xl overflow-x-hidden min-w-0 rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl flex items-center gap-2 text-[#22301E]">
              <Crosshair className="h-5 w-5 text-[#5B8C51]" />
              <span>Calibração de Impressão Elgin L42 Pro</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Compensação milimétrica para garantir que os elementos saiam no papel exatamente nas
              medidas físicas desenhadas na tela (1:1).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 min-w-0">
            {/* Status atual */}
            <div className="p-3 bg-[#F4F8F2] rounded-2xl border border-[#DCE8D6] text-xs space-y-1 min-w-0">
              <div className="flex items-center justify-between gap-2 font-bold text-[#2D5A27] min-w-0">
                <span className="truncate">Status da Calibração Ativa:</span>
                <span className="font-mono text-[11px] bg-white px-2 py-0.5 rounded-md border border-[#CDE0C7] shrink-0">
                  {calibration.is_active ? 'HABILITADA' : 'DESABILITADA'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-gray-700 min-w-0 flex-wrap">
                <span className="truncate">
                  Fator Escala X:{' '}
                  <strong className="font-mono">{calibration.scale_x.toFixed(4)}x</strong>
                </span>
                <span className="truncate">
                  Escala Y: <strong className="font-mono">{calibration.scale_y.toFixed(4)}x</strong>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-gray-700 min-w-0 flex-wrap">
                <span className="truncate">
                  Compensação Recuo X:{' '}
                  <strong className="font-mono">
                    {(calibration.offset_x_mm || 0).toFixed(1)}mm
                  </strong>
                </span>
                <span className="truncate">
                  Recuo Y:{' '}
                  <strong className="font-mono">
                    {(calibration.offset_y_mm || 0).toFixed(1)}mm
                  </strong>
                </span>
              </div>
            </div>

            {/* Passo a passo */}
            <div className="text-xs text-gray-700 space-y-2 bg-[#FAFDF9] p-3 rounded-2xl border border-[#E3EDE0]">
              <span className="font-bold text-[#2D5A27]">Como calibrar:</span>
              <ol className="list-decimal ml-4 space-y-1 text-[11px]">
                <li>
                  Clique em <strong>1. Imprimir Padrão</strong> para imprimir uma etiqueta de teste
                  com um quadrado de 33,0mm x 33,0mm.
                </li>
                <li>
                  Com régua milimetrada, meça o quadrado impresso e a distância até a margem
                  esquerda do papel.
                </li>
                <li>
                  Digite os valores medidos abaixo. O sistema recalcula os fatores de escala e
                  deslocamento automaticamente.
                </li>
              </ol>
            </div>

            {/* Inputs de medição */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
              <div className="min-w-0">
                <Label
                  className="text-[11px] font-bold text-[#22301E] block mb-1 truncate"
                  title="Largura medida do quadrado (alvo 33mm)"
                >
                  Largura medida do quadrado (alvo 33mm)
                </Label>
                <div className="flex items-center gap-1 min-w-0 w-full">
                  <Input
                    type="text"
                    value={measuredWidthInput}
                    onChange={(e) => setMeasuredWidthInput(e.target.value)}
                    placeholder="ex: 22"
                    className="h-9 min-w-0 w-full text-xs font-mono font-bold text-center rounded-xl"
                  />
                  <span className="text-xs text-gray-500 shrink-0">mm</span>
                </div>
              </div>

              <div className="min-w-0">
                <Label
                  className="text-[11px] font-bold text-[#22301E] block mb-1 truncate"
                  title="Altura medida do quadrado (alvo 33mm)"
                >
                  Altura medida do quadrado (alvo 33mm)
                </Label>
                <div className="flex items-center gap-1 min-w-0 w-full">
                  <Input
                    type="text"
                    value={measuredHeightInput}
                    onChange={(e) => setMeasuredHeightInput(e.target.value)}
                    placeholder="ex: 22"
                    className="h-9 min-w-0 w-full text-xs font-mono font-bold text-center rounded-xl"
                  />
                  <span className="text-xs text-gray-500 shrink-0">mm</span>
                </div>
              </div>

              <div className="min-w-0">
                <Label
                  className="text-[11px] font-bold text-[#22301E] block mb-1 truncate"
                  title="Distância da borda esquerda"
                >
                  Distância da borda esquerda
                </Label>
                <div className="flex items-center gap-1 min-w-0 w-full">
                  <Input
                    type="text"
                    value={measuredOffsetXInput}
                    onChange={(e) => setMeasuredOffsetXInput(e.target.value)}
                    placeholder="ex: 0"
                    className="h-9 min-w-0 w-full text-xs font-mono font-bold text-center rounded-xl"
                  />
                  <span className="text-xs text-gray-500 shrink-0">mm</span>
                </div>
              </div>

              <div className="min-w-0">
                <Label
                  className="text-[11px] font-bold text-[#22301E] block mb-1 truncate"
                  title="Distância da borda superior"
                >
                  Distância da borda superior
                </Label>
                <div className="flex items-center gap-1 min-w-0 w-full">
                  <Input
                    type="text"
                    value={measuredOffsetYInput}
                    onChange={(e) => setMeasuredOffsetYInput(e.target.value)}
                    placeholder="ex: 0"
                    className="h-9 min-w-0 w-full text-xs font-mono font-bold text-center rounded-xl"
                  />
                  <span className="text-xs text-gray-500 shrink-0">mm</span>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="flex items-center justify-between gap-2 flex-wrap pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetCalibration}
              className="text-xs text-gray-600 hover:text-red-700 shrink-0"
            >
              Redefinir Padrão
            </Button>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrintCalibrationPattern}
                className="h-9 rounded-xl border-[#5B8C51] text-[#2D5A27] text-xs font-bold shrink-0"
              >
                1. Imprimir Padrão
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveCalibration}
                className="h-9 rounded-xl bg-[#2D5A27] hover:bg-[#20401C] text-white text-xs font-bold shrink-0"
              >
                2. Salvar Calibração
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL 5: CARREGAR OS (VARIÁVEIS DA ETIQUETA) */}
      <Dialog open={isOsModalOpen} onOpenChange={setIsOsModalOpen}>
        <DialogContent className="max-w-[min(90vw,28rem)] w-[calc(100vw-2rem)] overflow-x-hidden min-w-0 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#5B8C51]" />
              Carregar Ordem de Serviço
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Selecione uma OS para preencher as variáveis da etiqueta ({'{os_numero}'},{' '}
              {'{cliente}'}, {'{vendedor}'}, {'{data}'}, etc.).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-1 min-w-0">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6E7A68]" />
              <Input
                value={osSearchQuery}
                onChange={(e) => setOsSearchQuery(e.target.value)}
                placeholder="Buscar por nº, cliente, descrição ou OC..."
                className="h-9 pl-9 text-xs rounded-xl"
              />
            </div>

            <div className="max-h-72 overflow-y-auto space-y-1.5 min-w-0">
              {loadingServiceOrders ? (
                <div className="text-center py-6 text-xs text-gray-500">
                  <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-[#5B8C51]" />
                  Carregando ordens de serviço...
                </div>
              ) : filteredServiceOrders.length === 0 ? (
                <div className="text-center py-6 text-xs text-gray-500">
                  {serviceOrdersList.length === 0
                    ? 'Nenhuma Ordem de Serviço cadastrada.'
                    : 'Nenhuma OS encontrada para a busca.'}
                </div>
              ) : (
                filteredServiceOrders.map((os) => {
                  const officialNum = formatOrderOfficialNumber(
                    os.number,
                    os.order_seq,
                    os.order_year,
                  )
                  const clientName =
                    os.expand?.client?.trade_name || os.expand?.client?.name || os.client || ''
                  const isSelected = selectedOsId === os.id
                  return (
                    <button
                      key={os.id}
                      type="button"
                      onClick={() => setSelectedOsId(os.id)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-colors min-w-0 ${
                        isSelected
                          ? 'border-[#5B8C51] bg-[#F4F8F2]'
                          : 'border-[#DCE8D6] bg-white hover:bg-[#F4F8F2]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0 flex-wrap">
                        <span className="font-semibold text-[#22301E] text-xs truncate min-w-0">
                          {officialNum}
                        </span>
                        {isSelected && (
                          <span className="text-[9px] bg-[#2D5A27] text-white px-1.5 py-0.5 rounded-md font-bold shrink-0">
                            Selecionada
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#6E7A68] mt-0.5 truncate min-w-0">
                        {clientName || 'Sem cliente'}
                        {os.description ? ` · ${os.description}` : ''}
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          <DialogFooter className="flex flex-row items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsOsModalOpen(false)}
              className="rounded-xl text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleApplyOsBind}
              disabled={!selectedOsId || isApplyingOs}
              className="rounded-xl text-xs bg-[#5B8C51] hover:bg-[#3F6B37] text-white flex items-center gap-1.5"
            >
              {isApplyingOs && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Aplicar Dados da OS
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
