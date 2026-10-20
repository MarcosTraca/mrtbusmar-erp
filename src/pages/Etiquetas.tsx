import React, { useState, useEffect, useRef } from 'react'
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
  RefreshCw,
  Maximize2,
  X,
  Upload,
  Download,
  FileUp,
  FileDown,
  Layers,
  ArrowUp,
  ArrowDown,
  Sparkles,
} from 'lucide-react'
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
import { getItems, type ItemModel } from '@/services/items'
import { getClients, type ClientModel } from '@/services/clients'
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
import { formatCurrencyBRL } from '@/lib/formatters'

const STORAGE_CONFIG_KEY = 'mrt_busmar_label_config_v1'

const PRESETS = [
  { label: '50 x 25 mm (Padrão Pequena)', width: 50, height: 25 },
  { label: '58 x 30 mm (Mini Térmica)', width: 58, height: 30 },
  { label: '75 x 50 mm (Média)', width: 75, height: 50 },
  { label: '100 x 50 mm (Grande)', width: 100, height: 50 },
  { label: '100 x 150 mm (4x6" Transporte/Envio)', width: 100, height: 150 },
  { label: 'A4 (210 x 297 mm)', width: 210, height: 297 },
]

export default function Etiquetas() {
  const { toast } = useToast()

  // 1. Configuração da etiqueta
  const [config, setConfig] = useState<LabelConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CONFIG_KEY)
      if (saved) {
        return JSON.parse(saved)
      }
    } catch {
      /* ignore */
    }
    return {
      width_mm: 50,
      height_mm: 25,
      marginTop_mm: 1,
      marginBottom_mm: 1,
      marginLeft_mm: 1,
      marginRight_mm: 1,
      rotation: 0,
      copies: 1,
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

  // 2. Elementos da etiqueta
  const [elements, setElements] = useState<LabelElement[]>([
    {
      id: 'el_1',
      type: 'text',
      x_mm: 1,
      y_mm: 1,
      width_mm: 48,
      height_mm: 6,
      content: '{descricao}',
      fontSize: 10,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'center',
    },
    {
      id: 'el_2',
      type: 'barcode',
      x_mm: 4,
      y_mm: 8,
      width_mm: 42,
      height_mm: 11,
      content: '{codigo}',
      barcodeFormat: 'CODE128',
      displayValue: true,
      fontSize: 8,
    },
    {
      id: 'el_3',
      type: 'text',
      x_mm: 1,
      y_mm: 20,
      width_mm: 48,
      height_mm: 4,
      content: 'R$ {preco}',
      fontSize: 9,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'center',
    },
  ])

  const [selectedElementId, setSelectedElementId] = useState<string | null>('el_1')

  // 3. Variáveis de vinculação dinâmica
  const [variables, setVariables] = useState<Record<string, string>>({
    codigo: 'PRD-00142',
    descricao: 'BARRA CHATA FERRO 1" x 1/8"',
    preco: '45,90',
    cliente: 'MRT Busmar Indústria',
  })

  // 4. Produtos e Clientes do PocketBase para preenchimento rápido
  const [itemsList, setItemsList] = useState<ItemModel[]>([])
  const [clientsList, setClientsList] = useState<ClientModel[]>([])
  const [isProductModalOpen, setIsProductModalOpen] = useState(false)
  const [selectedItemForBind, setSelectedItemForBind] = useState<string>('')
  const [selectedClientForBind, setSelectedClientForBind] = useState<string>('')
  const [loadingItems, setLoadingItems] = useState(false)

  // 5. Modelos (Templates) salvos no PocketBase
  const [templates, setTemplates] = useState<LabelTemplateModel[]>([])
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false)
  const [templateNameInput, setTemplateNameInput] = useState('')
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null)
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [loadingTemplates, setLoadingTemplates] = useState(false)

  // Zoom da pré-visualização (escala visual em pixels por mm)
  // 1 mm em 96 DPI é aprox 3.78px. Para telas grandes damos zoom configurável.
  const [previewZoom, setPreviewZoom] = useState<number>(4.0) // 1mm = 4px

  // Canvas ref para drag and drop
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const [draggingElementId, setDraggingElementId] = useState<string | null>(null)
  const dragStartOffset = useRef<{ x: number; y: number }>({ x: 0, y: 0 })

  // Estados para importação de imagem como base da etiqueta
  const [isImportImageModalOpen, setIsImportImageModalOpen] = useState(false)
  const [pendingBaseImageData, setPendingBaseImageData] = useState<{
    dataUrl: string
    fileName: string
    imgWidth: number
    imgHeight: number
  } | null>(null)
  const [importPresetChoice, setImportPresetChoice] = useState<string>('50x25')
  const [customImportWidth, setCustomImportWidth] = useState<number>(50)
  const [customImportHeight, setCustomImportHeight] = useState<number>(25)
  const [importClearOtherElements, setImportClearOtherElements] = useState<boolean>(false)
  const fileInputImageRef = useRef<HTMLInputElement | null>(null)
  const fileInputJsonRef = useRef<HTMLInputElement | null>(null)

  // Carregar produtos e templates ao abrir a tela
  useEffect(() => {
    loadTemplates()
    loadItems()
  }, [])

  const loadTemplates = async () => {
    setLoadingTemplates(true)
    try {
      const list = await getLabelTemplates()
      setTemplates(list)
    } catch (err) {
      console.warn('Erro ao carregar templates de etiquetas:', err)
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

  // Adicionar novo elemento
  const handleAddElement = (type: LabelElement['type']) => {
    const newId = `el_${Date.now()}`
    let newElement: LabelElement

    if (type === 'text') {
      newElement = {
        id: newId,
        type: 'text',
        x_mm: 2,
        y_mm: 2,
        width_mm: Math.min(40, config.width_mm - 4),
        height_mm: 6,
        content: 'Novo Texto',
        fontSize: 10,
        fontFamily: 'Arial',
        fontWeight: 'normal',
        textAlign: 'left',
      }
    } else if (type === 'barcode') {
      newElement = {
        id: newId,
        type: 'barcode',
        x_mm: 2,
        y_mm: 5,
        width_mm: Math.min(40, config.width_mm - 4),
        height_mm: 12,
        content: '{codigo}',
        barcodeFormat: 'CODE128',
        displayValue: true,
        fontSize: 8,
      }
    } else if (type === 'qrcode') {
      newElement = {
        id: newId,
        type: 'qrcode',
        x_mm: 2,
        y_mm: 2,
        width_mm: Math.min(20, config.width_mm - 4),
        height_mm: Math.min(20, config.height_mm - 4),
        content: 'https://mrtbusmar.com.br',
      }
    } else {
      newElement = {
        id: newId,
        type: 'image',
        x_mm: 2,
        y_mm: 2,
        width_mm: Math.min(20, config.width_mm - 4),
        height_mm: Math.min(15, config.height_mm - 4),
        content: 'Logo',
        imageData: '',
      }
    }

    setElements((prev) => [...prev, newElement])
    setSelectedElementId(newId)
  }

  // Remover elemento
  const handleDeleteElement = (id: string) => {
    setElements((prev) => prev.filter((el) => el.id !== id))
    if (selectedElementId === id) {
      setSelectedElementId(null)
    }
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

  // Ajustar elemento de imagem para preencher toda a área útil da etiqueta
  const handleFitImageToLabel = (elId: string) => {
    const usableWidth = Math.max(
      1,
      config.width_mm - (config.marginLeft_mm || 0) - (config.marginRight_mm || 0),
    )
    const usableHeight = Math.max(
      1,
      config.height_mm - (config.marginTop_mm || 0) - (config.marginBottom_mm || 0),
    )
    setElements((prev) =>
      prev.map((el) =>
        el.id === elId
          ? {
              ...el,
              x_mm: 0,
              y_mm: 0,
              width_mm: usableWidth,
              height_mm: usableHeight,
            }
          : el,
      ),
    )
    toast({
      title: 'Ajustado à etiqueta',
      description: `Imagem redimensionada para ocupar a área útil (${usableWidth}x${usableHeight}mm).`,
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
        // Cria elemento de imagem
        const newId = `el_${Date.now()}`
        const newEl: LabelElement = {
          id: newId,
          type: 'image',
          x_mm: 2,
          y_mm: 2,
          width_mm: 20,
          height_mm: 15,
          content: file.name,
          imageData: dataUrl,
        }
        setElements((prev) => [...prev, newEl])
        setSelectedElementId(newId)
      }
      toast({
        title: 'Imagem carregada',
        description: 'A imagem foi incluída na etiqueta com sucesso.',
      })
      e.target.value = ''
    }
    reader.readAsDataURL(file)
  }

  // 1. IMPORTAR IMAGEM COMO BASE DA ETIQUETA (arte pronta em arquivo)
  const handleSelectBaseImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 2.5 * 1024 * 1024) {
      toast({
        title: 'Arquivo de imagem acima de 2.5MB',
        description:
          'Recomendamos imagens de até ~2MB para melhor desempenho de salvamento e renderização térmica.',
        variant: 'destructive',
      })
      e.target.value = ''
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string
      // Carregar a imagem para inspecionar proporções nativas
      const img = new Image()
      img.onload = () => {
        setPendingBaseImageData({
          dataUrl,
          fileName: file.name,
          imgWidth: img.width,
          imgHeight: img.height,
        })
        // Sugere tamanho compatível ou o tamanho atual da etiqueta
        const currentMatch = PRESETS.find(
          (p) => p.width === config.width_mm && p.height === config.height_mm,
        )
        if (currentMatch) {
          setImportPresetChoice(`${currentMatch.width}x${currentMatch.height}`)
        } else {
          setImportPresetChoice('custom')
          setCustomImportWidth(config.width_mm)
          setCustomImportHeight(config.height_mm)
        }
        setIsImportImageModalOpen(true)
      }
      img.src = dataUrl
      e.target.value = ''
    }
    reader.readAsDataURL(file)
  }

  // Confirmação da importação da arte base como elemento de fundo
  const handleConfirmBaseImageImport = () => {
    if (!pendingBaseImageData) return

    let finalWidth = config.width_mm
    let finalHeight = config.height_mm

    if (importPresetChoice === 'custom') {
      finalWidth = Math.max(10, customImportWidth)
      finalHeight = Math.max(10, customImportHeight)
    } else {
      const presetFound = PRESETS.find((p) => `${p.width}x${p.height}` === importPresetChoice)
      if (presetFound) {
        finalWidth = presetFound.width
        finalHeight = presetFound.height
      }
    }

    // Atualiza o tamanho da etiqueta
    setConfig((prev) => ({
      ...prev,
      width_mm: finalWidth,
      height_mm: finalHeight,
    }))

    // Área útil respeitando margens
    const leftMargin = config.marginLeft_mm || 0
    const topMargin = config.marginTop_mm || 0
    const rightMargin = config.marginRight_mm || 0
    const bottomMargin = config.marginBottom_mm || 0

    const usableWidth = Math.max(1, finalWidth - leftMargin - rightMargin)
    const usableHeight = Math.max(1, finalHeight - topMargin - bottomMargin)

    const baseElementId = `base_img_${Date.now()}`
    const baseElement: LabelElement = {
      id: baseElementId,
      type: 'image',
      x_mm: 0,
      y_mm: 0,
      width_mm: usableWidth,
      height_mm: usableHeight,
      content: `Base: ${pendingBaseImageData.fileName}`,
      imageData: pendingBaseImageData.dataUrl,
    }

    if (importClearOtherElements) {
      // Começa limpo só com a imagem base e adiciona sugestões úteis
      setElements([baseElement])
    } else {
      // Inserir no início do array para ficar no fundo (atrás dos textos e códigos)
      setElements((prev) => [baseElement, ...prev])
    }

    setSelectedElementId(baseElementId)
    setIsImportImageModalOpen(false)
    setPendingBaseImageData(null)

    toast({
      title: 'Etiqueta pronta importada!',
      description: `Imagem inserida como base (${finalWidth}x${finalHeight}mm). Agora você pode sobrepor códigos de barra, QR Code e textos.`,
    })
  }

  // 2. EXPORTAR MODELO SALVO (.json)
  const handleExportTemplateJson = (tpl?: LabelTemplateModel) => {
    try {
      const templateToExport = tpl
        ? {
            name: tpl.name,
            width_mm: tpl.width_mm,
            height_mm: tpl.height_mm,
            elements: tpl.elements,
            config: tpl.config || {},
            exportedAt: new Date().toISOString(),
            app: 'MRT Busmar',
            version: '0.0.165',
          }
        : {
            name: templateNameInput.trim() || `Modelo ${config.width_mm}x${config.height_mm}`,
            width_mm: config.width_mm,
            height_mm: config.height_mm,
            elements,
            config,
            exportedAt: new Date().toISOString(),
            app: 'MRT Busmar',
            version: '0.0.165',
          }

      const jsonStr = JSON.stringify(templateToExport, null, 2)
      const blob = new Blob([jsonStr], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const sanitizedName = (templateToExport.name || 'modelo_etiqueta')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '_')
      const a = document.createElement('a')
      a.href = url
      a.download = `etiqueta_${sanitizedName}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      toast({
        title: 'Modelo exportado',
        description: `Arquivo .json de "${templateToExport.name}" baixado com sucesso.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao exportar modelo',
        description: err?.message || 'Falha ao gerar arquivo .json.',
        variant: 'destructive',
      })
    }
  }

  // 2. IMPORTAR MODELO (.json)
  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string
        const parsed = JSON.parse(text)

        if (!parsed || (!parsed.elements && !parsed.width_mm)) {
          throw new Error('Arquivo JSON inválido. Formato não reconhecido como modelo de etiqueta.')
        }

        const importedName = parsed.name ? String(parsed.name).trim() : 'Modelo Importado'
        const existingNames = templates.map((t) => t.name.toLowerCase())
        const finalName = existingNames.includes(importedName.toLowerCase())
          ? `${importedName} (importado)`
          : importedName

        const width = Number(parsed.width_mm) || 50
        const height = Number(parsed.height_mm) || 25
        const rawElements = Array.isArray(parsed.elements) ? parsed.elements : []
        const parsedConfig = parsed.config && typeof parsed.config === 'object' ? parsed.config : {}

        // Cria o modelo no PocketBase
        const created = await createLabelTemplate({
          name: finalName,
          width_mm: width,
          height_mm: height,
          elements: rawElements,
          config: {
            width_mm: width,
            height_mm: height,
            marginTop_mm: parsedConfig.marginTop_mm ?? 1,
            marginBottom_mm: parsedConfig.marginBottom_mm ?? 1,
            marginLeft_mm: parsedConfig.marginLeft_mm ?? 1,
            marginRight_mm: parsedConfig.marginRight_mm ?? 1,
            rotation: parsedConfig.rotation ?? 0,
            copies: parsedConfig.copies ?? 1,
          },
        })

        // Aplica o modelo importado imediatamente no editor
        setActiveTemplateId(created.id)
        setTemplateNameInput(created.name)
        setConfig((prev) => ({
          ...prev,
          width_mm: width,
          height_mm: height,
          ...parsedConfig,
        }))
        setElements(rawElements)
        if (rawElements.length > 0) {
          setSelectedElementId(rawElements[0].id)
        }

        await loadTemplates()

        toast({
          title: 'Modelo importado com sucesso!',
          description: `O modelo "${created.name}" foi salvo na lista e carregado no editor.`,
        })
      } catch (err: any) {
        toast({
          title: 'Erro ao importar arquivo JSON',
          description: err?.message || 'Arquivo corrompido ou inválido.',
          variant: 'destructive',
        })
      } finally {
        e.target.value = ''
      }
    }
    reader.readAsText(file)
  }

  // Drag and drop do elemento no canvas em escala real
  const handleMouseDown = (e: React.MouseEvent, el: LabelElement) => {
    e.stopPropagation()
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
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingElementId || !canvasRef.current) return

    const canvasRect = canvasRef.current.getBoundingClientRect()
    const mouseX_mm = (e.clientX - canvasRect.left) / previewZoom
    const mouseY_mm = (e.clientY - canvasRect.top) / previewZoom

    let newX = Math.round((mouseX_mm - dragStartOffset.current.x) * 10) / 10
    let newY = Math.round((mouseY_mm - dragStartOffset.current.y) * 10) / 10

    // Trava dentro dos limites da etiqueta
    newX = Math.max(0, Math.min(newX, config.width_mm - 2))
    newY = Math.max(0, Math.min(newY, config.height_mm - 2))

    setElements((prev) =>
      prev.map((el) => (el.id === draggingElementId ? { ...el, x_mm: newX, y_mm: newY } : el)),
    )
  }

  const handleMouseUp = () => {
    setDraggingElementId(null)
  }

  // Salvar Template no PocketBase
  const handleSaveTemplate = async () => {
    if (!templateNameInput.trim()) {
      toast({
        title: 'Nome obrigatório',
        description: 'Por favor, informe um nome para o modelo.',
        variant: 'destructive',
      })
      return
    }

    setSavingTemplate(true)
    try {
      if (activeTemplateId) {
        // Atualiza existente
        await updateLabelTemplate(activeTemplateId, {
          name: templateNameInput.trim(),
          width_mm: config.width_mm,
          height_mm: config.height_mm,
          elements,
          config,
        })
        toast({
          title: 'Modelo atualizado',
          description: `O modelo "${templateNameInput}" foi salvo com sucesso no banco.`,
        })
      } else {
        // Cria novo
        const created = await createLabelTemplate({
          name: templateNameInput.trim(),
          width_mm: config.width_mm,
          height_mm: config.height_mm,
          elements,
          config,
        })
        setActiveTemplateId(created.id)
        toast({
          title: 'Modelo salvo',
          description: `O modelo "${created.name}" foi salvo com sucesso.`,
        })
      }
      setIsTemplateModalOpen(false)
      loadTemplates()
    } catch (err: any) {
      console.error(err)
      toast({
        title: 'Erro ao salvar modelo',
        description: err?.message || 'Falha ao persistir template.',
        variant: 'destructive',
      })
    } finally {
      setSavingTemplate(false)
    }
  }

  // Carregar Template selecionado
  const handleLoadTemplate = (tpl: LabelTemplateModel) => {
    setActiveTemplateId(tpl.id)
    setTemplateNameInput(tpl.name)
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
    }
    setIsTemplateModalOpen(false)
    toast({
      title: 'Modelo carregado',
      description: `O modelo "${tpl.name}" está pronto para edição ou impressão.`,
    })
  }

  // Excluir Template
  const handleDeleteTemplate = async (id: string, name: string) => {
    if (!confirm(`Deseja realmente excluir o modelo "${name}"?`)) return
    try {
      await deleteLabelTemplate(id)
      if (activeTemplateId === id) {
        setActiveTemplateId(null)
      }
      toast({
        title: 'Modelo excluído',
        description: `O modelo "${name}" foi removido do sistema.`,
      })
      loadTemplates()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir modelo',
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

    setVariables((prev) => ({
      ...prev,
      codigo: item?.id ? String(item.id).slice(-8).toUpperCase() : prev.codigo,
      descricao: item?.name || prev.descricao,
      preco:
        item?.price !== undefined && item.price !== null
          ? formatCurrencyBRL(item.price).replace('R$', '').trim()
          : prev.preco,
      cliente: client?.name || prev.cliente,
    }))

    setIsProductModalOpen(false)
    toast({
      title: 'Variáveis vinculadas!',
      description: `Dados de "${item?.name || client?.name}" aplicados à etiqueta.`,
    })
  }

  // Disparo da impressão via navegador
  const handlePrint = () => {
    window.print()
  }

  const selectedElement = elements.find((el) => el.id === selectedElementId)

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 animate-fade-in print:p-0">
      {/* Componente Invisível na Tela que Renderiza as Cópias para o window.print() */}
      <LabelPrintSheet config={config} elements={elements} variables={variables} />

      {/* Topo / Cabeçalho da Página */}
      <div className="bg-white dark:bg-[#161D15] rounded-3xl p-5 sm:p-6 border border-[#DCE8D6] dark:border-[#2C3629] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#EDF4E9] dark:bg-[#202C1E] text-[#3F6B37] dark:text-[#9AD88F] border border-[#8FB887]/40">
              Impressão Térmica & Etiquetas
            </span>
            <span className="text-xs font-semibold text-[#6E7A68] dark:text-[#9AAB96]">
              Elgin L42 Pro Full · Zebra · Argox · Folha A4
            </span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] dark:text-[#E2ECE0] tracking-tight">
            Editor & Impressora de Etiquetas
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] dark:text-[#9AAB96]">
            Configure dimensões em milímetros, adicione textos, códigos de barra (Code128, EAN-13),
            QR Codes e logotipos. Imprima diretamente pelo diálogo nativo do sistema operacional.
          </p>
        </div>

        {/* Botões de Ação Rápidos no Topo */}
        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {/* Input oculto para carregar arquivo de imagem como base */}
          <input
            ref={fileInputImageRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleSelectBaseImageFile}
            className="hidden"
          />

          {/* Input oculto para importar modelo .json */}
          <input
            ref={fileInputJsonRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJsonFile}
            className="hidden"
          />

          {/* 1. IMPORTAR ETIQUETA PRONTA (IMAGEM) */}
          <Button
            type="button"
            onClick={() => fileInputImageRef.current?.click()}
            className="h-10 px-3.5 rounded-xl bg-[#2D5A27] hover:bg-[#22451D] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs"
            title="Importar imagem pronta (PNG/JPG/SVG) como arte base da etiqueta"
          >
            <Upload className="h-4 w-4" />
            <span>Importar Etiqueta (imagem)</span>
          </Button>

          {/* 2. IMPORTAR MODELO JSON */}
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputJsonRef.current?.click()}
            className="h-10 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            title="Importar modelo salvo a partir de um arquivo .json"
          >
            <FileUp className="h-4 w-4" />
            <span>Importar (.json)</span>
          </Button>

          {/* EXPORTAR MODELO ATUAL JSON */}
          <Button
            type="button"
            variant="outline"
            onClick={() => handleExportTemplateJson()}
            className="h-10 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            title="Exportar a etiqueta atual como arquivo .json portátil"
          >
            <Download className="h-4 w-4" />
            <span>Exportar (.json)</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => setIsTemplateModalOpen(true)}
            className="h-10 px-3.5 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
          >
            <FolderOpen className="h-4 w-4" />
            <span>Modelos ({templates.length})</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => setIsProductModalOpen(true)}
            className="h-10 px-3.5 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
          >
            <Package className="h-4 w-4" />
            <span>Vincular Produto</span>
          </Button>

          <Button
            type="button"
            onClick={handlePrint}
            className="h-10 px-5 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs sm:text-sm font-semibold shadow-[0_2px_10px_rgba(91,140,81,0.25)] flex items-center gap-2"
          >
            <Printer className="h-4 w-4" />
            <span>Imprimir ({config.copies || 1}x)</span>
          </Button>
        </div>
      </div>

      {/* Box Informativo Elgin L42 Pro Full */}
      <div className="bg-[#FAFDF9] dark:bg-[#182017] border border-[#8FB887]/60 dark:border-[#3D5237] rounded-2xl p-4 flex items-start gap-3 print:hidden">
        <Info className="h-5 w-5 text-[#5B8C51] shrink-0 mt-0.5" />
        <div className="text-xs text-[#445240] dark:text-[#B0C2AC] space-y-1">
          <p className="font-semibold text-[#22301E] dark:text-[#E2ECE0]">
            Dica para Elgin L42 Pro Full e Impressoras Térmicas:
          </p>
          <p>
            Ao clicar em <strong>Imprimir</strong>, o navegador abrirá a tela de impressão.
            Certifique-se de selecionar a sua impressora (ex.: <em>Elgin L42 Pro Full</em>),
            conferir o tamanho de papel e desmarcar a opção "Cabeçalhos e rodapés" para uma
            impressão perfeita e alinhada na fita de etiquetas.
          </p>
        </div>
      </div>

      {/* Grid de 2 Colunas: Configurações & Elementos (Esquerda) vs Canvas de Pré-Visualização (Direita) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
        {/* Painel Esquerdo: 5 Colunas */}
        <div className="lg:col-span-5 space-y-5">
          {/* Aba de Controles */}
          <div className="bg-white dark:bg-[#161D15] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-2xs">
            <Tabs defaultValue="tamanho">
              <TabsList className="grid grid-cols-3 mb-4 bg-[#F4F8F2] dark:bg-[#1E251C] p-1 rounded-xl">
                <TabsTrigger value="tamanho" className="text-xs font-semibold rounded-lg">
                  Tamanho & Papel
                </TabsTrigger>
                <TabsTrigger value="elementos" className="text-xs font-semibold rounded-lg">
                  Elementos
                </TabsTrigger>
                <TabsTrigger value="variaveis" className="text-xs font-semibold rounded-lg">
                  Variáveis
                </TabsTrigger>
              </TabsList>

              {/* ABA 1: TAMANHO & PAPEL */}
              <TabsContent value="tamanho" className="space-y-4">
                {/* Presets Rápidos */}
                <div>
                  <Label className="text-xs font-bold text-[#6E7A68] dark:text-[#9AAB96] uppercase tracking-wider block mb-2">
                    Tamanhos Predefinidos (Presets)
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    {PRESETS.map((p) => {
                      const isSelected =
                        config.width_mm === p.width && config.height_mm === p.height
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => handleApplyPreset(p.width, p.height)}
                          className={`p-2 rounded-xl text-left text-xs border transition-all ${
                            isSelected
                              ? 'bg-[#EDF4E9] dark:bg-[#202C1E] border-[#5B8C51] text-[#3F6B37] dark:text-[#9AD88F] font-bold shadow-2xs'
                              : 'bg-white dark:bg-[#1A2218] border-[#DCE8D6] dark:border-[#2C3629] text-[#22301E] dark:text-[#D4DFD2] hover:bg-[#F4F8F2]'
                          }`}
                        >
                          <div className="truncate">{p.label}</div>
                          <div className="text-[10px] opacity-70">
                            {p.width} x {p.height} mm
                          </div>
                        </button>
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

                {/* Rotação e Quantidade de Cópias */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#F0F5EE] dark:border-[#222B20]">
                  <div>
                    <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      Orientação
                    </Label>
                    <Select
                      value={String(config.rotation)}
                      onValueChange={(val) =>
                        setConfig({ ...config, rotation: Number(val) as 0 | 90 })
                      }
                    >
                      <SelectTrigger className="mt-1 h-9 rounded-xl text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">Normal (0°)</SelectItem>
                        <SelectItem value="90">Girar 90° (Paisagem)</SelectItem>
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

              {/* ABA 2: ELEMENTOS */}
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
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {elements.map((el, idx) => {
                      const isSelected = el.id === selectedElementId
                      return (
                        <div
                          key={el.id}
                          onClick={() => setSelectedElementId(el.id)}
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
                            {el.type === 'text' && <Type className="h-3.5 w-3.5 shrink-0" />}
                            {el.type === 'barcode' && <Barcode className="h-3.5 w-3.5 shrink-0" />}
                            {el.type === 'qrcode' && <QrCode className="h-3.5 w-3.5 shrink-0" />}
                            {el.type === 'image' && <ImageIcon className="h-3.5 w-3.5 shrink-0" />}
                            <span className="truncate">{el.content || `(${el.type})`}</span>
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

                    {/* Botões rápidos para Imagem */}
                    {selectedElement.type === 'image' && (
                      <div className="flex items-center gap-2 pt-1">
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
                          onChange={(e) =>
                            updateSelectedElement({ width_mm: Number(e.target.value) || 1 })
                          }
                          className="h-8 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6E7A68]">Alt. mm</span>
                        <Input
                          type="number"
                          step="0.5"
                          value={selectedElement.height_mm}
                          onChange={(e) =>
                            updateSelectedElement({ height_mm: Number(e.target.value) || 1 })
                          }
                          className="h-8 rounded-lg text-xs"
                        />
                      </div>
                    </div>

                    {/* Opções específicas para TEXTO */}
                    {selectedElement.type === 'text' && (
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#8FB887]/20">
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
                            onValueChange={(val: any) => updateSelectedElement({ fontFamily: val })}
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
                            onValueChange={(val: any) => updateSelectedElement({ textAlign: val })}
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
                    )}

                    {/* Opções específicas para BARCODE */}
                    {selectedElement.type === 'barcode' && (
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#8FB887]/20">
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
                    )}
                  </div>
                )}
              </TabsContent>

              {/* ABA 3: VARIÁVEIS */}
              <TabsContent value="variaveis" className="space-y-3">
                <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
                  Insira as tags abaixo em qualquer campo de texto, código de barra ou QR Code. Ao
                  imprimir ou vincular um produto, elas são substituídas automaticamente pelos
                  valores reais:
                </p>

                <div className="space-y-2 pt-1">
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{codigo}'}
                    </Label>
                    <Input
                      value={variables.codigo}
                      onChange={(e) => setVariables({ ...variables, codigo: e.target.value })}
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{descricao}'}
                    </Label>
                    <Input
                      value={variables.descricao}
                      onChange={(e) => setVariables({ ...variables, descricao: e.target.value })}
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{preco}'}
                    </Label>
                    <Input
                      value={variables.preco}
                      onChange={(e) => setVariables({ ...variables, preco: e.target.value })}
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                      {'{cliente}'}
                    </Label>
                    <Input
                      value={variables.cliente}
                      onChange={(e) => setVariables({ ...variables, cliente: e.target.value })}
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsProductModalOpen(true)}
                  className="w-full mt-2 h-9 rounded-xl border-[#8FB887] text-[#3F6B37] text-xs font-semibold"
                >
                  <Package className="h-4 w-4 mr-2" /> Puxar de Produto Cadastrado
                </Button>
              </TabsContent>
            </Tabs>
          </div>
        </div>

        {/* Painel Direito: Canvas de Pré-Visualização Interativo (7 Colunas) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-[#161D15] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-2xs space-y-3">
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

              {/* Controle de Zoom */}
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#6E7A68]">Zoom:</span>
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.max(2, z - 0.5))}
                  className="px-2 py-1 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 rounded font-bold"
                >
                  -
                </button>
                <span className="font-semibold text-xs min-w-10 text-center">
                  {Math.round((previewZoom / 3.78) * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.min(8, z + 0.5))}
                  className="px-2 py-1 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 rounded font-bold"
                >
                  +
                </button>
              </div>
            </div>

            <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
              💡 <strong>Arraste os elementos</strong> dentro da área pontilhada para
              reposicioná-los visualmente na etiqueta.
            </p>

            {/* Container Centralizado com Scroll se o tamanho for grande */}
            <div className="overflow-auto p-6 bg-[#EBF0E8] dark:bg-[#0F140E] rounded-2xl flex items-center justify-center min-h-[380px]">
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

                {/* Renderização de cada elemento no canvas */}
                {elements.map((el) => {
                  const isSelected = el.id === selectedElementId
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
                      />
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Rodapé com atalhos de impressão */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-[#6E7A68]">
                Etiquetas no lote: <strong>{config.copies || 1}</strong>
              </span>
              <Button
                type="button"
                onClick={handlePrint}
                className="h-10 px-6 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-xs flex items-center gap-2"
              >
                <Printer className="h-4 w-4" />
                <span>Imprimir Agora</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL 1: SALVAR / CARREGAR MODELOS (TEMPLATES) */}
      <Dialog open={isTemplateModalOpen} onOpenChange={setIsTemplateModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl">
              Modelos de Etiquetas Salvos
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Gerencie seus modelos de etiqueta salvos no sistema.
            </DialogDescription>
          </DialogHeader>

          {/* Salvar modelo atual */}
          <div className="space-y-2 p-3 rounded-xl bg-[#FAFCF9] border border-[#DCE8D6]">
            <Label className="text-xs font-semibold">Salvar Configuração Atual Como Modelo</Label>
            <div className="flex items-center gap-2">
              <Input
                placeholder="Ex.: Etiqueta Elgin 50x25 Produtos"
                value={templateNameInput}
                onChange={(e) => setTemplateNameInput(e.target.value)}
                className="h-9 text-xs rounded-xl"
              />
              <Button
                type="button"
                onClick={handleSaveTemplate}
                disabled={savingTemplate}
                className="h-9 px-4 rounded-xl bg-[#5B8C51] text-white text-xs font-semibold shrink-0"
              >
                {savingTemplate ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-1" />
                )}
                Salvar
              </Button>
            </div>
          </div>

          {/* Lista de Modelos */}
          <div className="space-y-2 pt-2">
            <Label className="text-xs font-bold text-[#6E7A68] uppercase">
              Modelos Existentes ({templates.length})
            </Label>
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
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-2.5 rounded-xl border border-[#DCE8D6] bg-white flex items-center justify-between text-xs hover:bg-[#F4F8F2] transition-colors"
                  >
                    <div>
                      <div className="font-semibold text-[#22301E]">{tpl.name}</div>
                      <div className="text-[10px] text-[#6E7A68]">
                        {tpl.width_mm}x{tpl.height_mm} mm ·{' '}
                        {Array.isArray(tpl.elements) ? tpl.elements.length : 0} elementos
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleLoadTemplate(tpl)}
                        className="h-7 px-2.5 text-xs rounded-lg text-[#3F6B37] border-[#8FB887]"
                      >
                        Carregar
                      </Button>
                      <button
                        type="button"
                        onClick={() => handleExportTemplateJson(tpl)}
                        className="p-1.5 text-gray-600 hover:text-[#2D5A27] rounded-lg"
                        title="Exportar como .json"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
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
                ))}
              </div>
            )}
          </div>

          <DialogFooter className="flex flex-row items-center justify-between sm:justify-between w-full pt-2 border-t border-[#F0F5EE] dark:border-[#222B20]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputJsonRef.current?.click()}
              className="rounded-xl text-xs border-[#8FB887] text-[#3F6B37] flex items-center gap-1.5"
            >
              <FileUp className="h-3.5 w-3.5" />
              Importar arquivo .json
            </Button>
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

      {/* MODAL 3: IMPORTAR IMAGEM COMO BASE DA ETIQUETA */}
      <Dialog open={isImportImageModalOpen} onOpenChange={setIsImportImageModalOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl flex items-center gap-2">
              <Upload className="h-5 w-5 text-[#3F6B37]" />
              <span>Importar Etiqueta Pronta (Imagem Base)</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              A imagem selecionada será inserida como elemento base na etiqueta. Você poderá
              sobrepor códigos de barras, QR Codes e variáveis ({'{codigo}'}, {'{descricao}'},{' '}
              {'{preco}'}, {'{cliente}'}).
            </DialogDescription>
          </DialogHeader>

          {pendingBaseImageData && (
            <div className="space-y-4 py-1">
              {/* Pré-visualização da imagem escolhida */}
              <div className="p-3 bg-[#F4F8F2] dark:bg-[#1A2218] rounded-xl border border-[#DCE8D6] flex items-center gap-3">
                <div className="w-20 h-16 bg-white dark:bg-black/20 rounded-lg border border-[#8FB887]/40 flex items-center justify-center overflow-hidden shrink-0">
                  <img
                    src={pendingBaseImageData.dataUrl}
                    alt="Arte da etiqueta"
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <div className="text-xs space-y-1 min-w-0">
                  <div className="font-semibold text-[#22301E] dark:text-[#E2ECE0] truncate">
                    {pendingBaseImageData.fileName}
                  </div>
                  <div className="text-[11px] text-[#6E7A68]">
                    Dimensões da imagem original: {pendingBaseImageData.imgWidth} ×{' '}
                    {pendingBaseImageData.imgHeight} px
                  </div>
                  <div className="inline-flex items-center gap-1 text-[10px] text-[#3F6B37] font-semibold bg-[#EDF4E9] px-2 py-0.5 rounded-full">
                    <Sparkles className="h-3 w-3" /> Fundo pronto para impressão térmica
                  </div>
                </div>
              </div>

              {/* Escolha do Tamanho / Preset */}
              <div>
                <Label className="text-xs font-bold text-[#6E7A68] uppercase tracking-wider block mb-2">
                  Escolha o Tamanho da Etiqueta
                </Label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PRESETS.map((p) => {
                    const val = `${p.width}x${p.height}`
                    const isSelected = importPresetChoice === val
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setImportPresetChoice(val)
                          setCustomImportWidth(p.width)
                          setCustomImportHeight(p.height)
                        }}
                        className={`p-2 rounded-xl text-left text-xs border transition-all ${
                          isSelected
                            ? 'bg-[#EDF4E9] dark:bg-[#202C1E] border-[#5B8C51] text-[#3F6B37] dark:text-[#9AD88F] font-bold shadow-2xs'
                            : 'bg-white dark:bg-[#1A2218] border-[#DCE8D6] text-[#22301E] hover:bg-[#F4F8F2]'
                        }`}
                      >
                        <div className="truncate font-semibold">
                          {p.width}x{p.height} mm
                        </div>
                        <div className="text-[10px] opacity-70 truncate">
                          {p.label.split('(')[1]?.replace(')', '') || p.label}
                        </div>
                      </button>
                    )
                  })}

                  <button
                    type="button"
                    onClick={() => setImportPresetChoice('custom')}
                    className={`p-2 rounded-xl text-left text-xs border transition-all ${
                      importPresetChoice === 'custom'
                        ? 'bg-[#EDF4E9] dark:bg-[#202C1E] border-[#5B8C51] text-[#3F6B37] dark:text-[#9AD88F] font-bold shadow-2xs'
                        : 'bg-white dark:bg-[#1A2218] border-[#DCE8D6] text-[#22301E] hover:bg-[#F4F8F2]'
                    }`}
                  >
                    <div className="font-semibold">Personalizado</div>
                    <div className="text-[10px] opacity-70">Definir largura × altura</div>
                  </button>
                </div>
              </div>

              {/* Dimensões customizadas se selecionado */}
              {importPresetChoice === 'custom' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-[#FAFDF9] rounded-xl border border-[#DCE8D6]">
                  <div>
                    <Label className="text-xs font-semibold text-[#22301E]">Largura (mm)</Label>
                    <Input
                      type="number"
                      min={10}
                      max={300}
                      value={customImportWidth}
                      onChange={(e) => setCustomImportWidth(Number(e.target.value) || 10)}
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-[#22301E]">Altura (mm)</Label>
                    <Input
                      type="number"
                      min={10}
                      max={400}
                      value={customImportHeight}
                      onChange={(e) => setCustomImportHeight(Number(e.target.value) || 10)}
                      className="mt-1 h-8 text-xs rounded-lg"
                    />
                  </div>
                </div>
              )}

              {/* Opções adicionais */}
              <div className="pt-2 border-t border-[#F0F5EE] dark:border-[#222B20] space-y-2">
                <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={importClearOtherElements}
                    onChange={(e) => setImportClearOtherElements(e.target.checked)}
                    className="rounded border-gray-300 text-[#5B8C51] focus:ring-[#5B8C51]"
                  />
                  <span>
                    Substituir elementos atuais (iniciar etiqueta limpa apenas com esta imagem base)
                  </span>
                </label>
                <p className="text-[11px] text-[#6E7A68]">
                  Ao desmarcar, a imagem será posicionada no fundo e os elementos de texto e códigos
                  atuais continuarão por cima dela.
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsImportImageModalOpen(false)
                setPendingBaseImageData(null)
              }}
              className="rounded-xl text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleConfirmBaseImageImport}
              className="rounded-xl text-xs bg-[#2D5A27] hover:bg-[#22451D] text-white flex items-center gap-1.5"
            >
              <Check className="h-4 w-4" />
              Inserir na Etiqueta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL 2: VINCULAR COM DADOS DO SISTEMA (PRODUTOS / CLIENTES) */}
      <Dialog open={isProductModalOpen} onOpenChange={setIsProductModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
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
    </div>
  )
}
