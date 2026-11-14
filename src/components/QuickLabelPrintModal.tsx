import React, { useState, useEffect, useMemo } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Printer, Tag, Loader2, Info, Check, CheckSquare, Square, Layers } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import {
  getLabelTemplates,
  type LabelTemplateModel,
  type LabelConfig,
  type LabelElement,
} from '@/services/labelTemplates'
import { LabelPrintSheet } from './LabelPrintSheet'
import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'
import { LabelPreviewCanvas } from './LabelPreviewCanvas'
import {
  getDefaultLabelSize,
  getDefaultTemplateForDestination,
  normalizeLabelVariables,
  buildStructuredOSElements,
  hasDynamicLabelTokens,
  appendOSDataRowsToTemplate,
} from '@/lib/labelUtils'
import {
  getActiveCalibration,
  saveCalibration,
  resetCalibration,
  buildCalibrationElements,
  type LabelCalibrationData,
  DEFAULT_CALIBRATION,
} from '@/services/labelCalibration'
import { Sliders, RotateCcw, Crosshair, Maximize2, RefreshCw } from 'lucide-react'
import { getLabelRotate90Enabled, setLabelRotate90Enabled } from '@/lib/labelRotation'

export interface QuickLabelItemOption {
  id: string
  code?: string
  name: string
  quantity?: number
  unit?: string
  printQuantity?: number
}

export interface QuickLabelPrintModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  description?: string
  defaultVariables: Record<string, string>
  targetType?: 'item' | 'os'
  suggestedTemplateName?: string
  items?: QuickLabelItemOption[]
}

export const QuickLabelPrintModal: React.FC<QuickLabelPrintModalProps> = ({
  isOpen,
  onClose,
  title = 'Imprimir Etiqueta',
  description = 'Escolha um modelo salvo, defina o número de cópias e imprima diretamente.',
  defaultVariables,
  targetType = 'item',
  suggestedTemplateName,
  items = [],
}) => {
  const [templates, setTemplates] = useState<LabelTemplateModel[]>([])
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('')
  const [copies, setCopies] = useState<number>(1)
  const { toast } = useToast()
  const [filterTab, setFilterTab] = useState<'todos' | 'vendas_producao' | 'geral' | 'financeiro'>(
    targetType === 'os' ? 'vendas_producao' : 'todos',
  )
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape')
  const [loading, setLoading] = useState<boolean>(false)
  const [isPrinting, setIsPrinting] = useState<boolean>(false)

  // Calibração guiada por régua
  const [calibration, setCalibration] = useState<LabelCalibrationData>(DEFAULT_CALIBRATION)
  const [showCalibrationBlock, setShowCalibrationBlock] = useState<boolean>(false)
  const [measuredWidthInput, setMeasuredWidthInput] = useState<string>('23')
  const [measuredHeightInput, setMeasuredHeightInput] = useState<string>('31')
  const [measuredOffsetXInput, setMeasuredOffsetXInput] = useState<string>('4')
  const [measuredOffsetYInput, setMeasuredOffsetYInput] = useState<string>('14')
  const [isPrintingCalibration, setIsPrintingCalibration] = useState<boolean>(false)
  const [isCalibratingSheetActive, setIsCalibratingSheetActive] = useState<boolean>(false)
  // 0.0.690/0.0.698 — Rotação 90° do conteúdo na imagem impressa (Elgin L42 Pro,
  // papel 2×4" retrato): a etiqueta sai girada (legível girando a peça), ÚNICA
  // rotação da cadeia — feita no RASTERIZADOR (rotateCanvas90 sobre o canvas
  // final), nunca em CSS sobre a imagem. 0.0.698: o SELETOR "Horizontal /
  // Vertical" do bloco de cópias agora controla a MESMA rotação (era apenas
  // visual — "Vertical" não afetava a impressão e a impressão saía conforme o
  // toggle dedicado). Persistido em localStorage; preview da tela NUNCA gira.
  const [rotate90, setRotate90] = useState<boolean>(true)
  useEffect(() => {
    if (isOpen) setRotate90(getLabelRotate90Enabled())
  }, [isOpen])
  const handleSetOrientation = (next: 'landscape' | 'portrait') => {
    setOrientation(next)
    // 0.0.698: "Horizontal" = etiqueta deitada (rotação 90° no rasterizador, sai
    // legível girando a peça); "Vertical" = caminho antigo (sem rotação).
    const rotate = next === 'landscape'
    setRotate90(rotate)
    setLabelRotate90Enabled(rotate)
    setOrientationTouched(true)
  }
  // Se o usuário já escolheu uma orientação nesta sessão, não sobrescrever com
  // o estado do localStorage ao trocar de modelo/aba.
  const [orientationTouched, setOrientationTouched] = useState(false)
  // 0.0.698: o seletor e o toggle dedicado são UM controle só — qualquer mudança
  // da rotação reflete no seletor (Horizontal = rotacionada, Vertical = direta).
  useEffect(() => {
    setOrientation(rotate90 ? 'landscape' : 'portrait')
  }, [rotate90])
  const handleToggleRotate90 = () => {
    const next = !rotate90
    setRotate90(next)
    setLabelRotate90Enabled(next)
    toast({
      title: next ? 'Rotação 90° ATIVADA' : 'Rotação 90° DESATIVADA',
      description: next
        ? 'A etiqueta sai em retrato (50×100 mm): gire a etiqueta ao remover da Elgin para ler o conteúdo.'
        : 'Volta a sair em paisagem 100×50 mm (caminho antigo). Use apenas para teste.',
    })
  }

  // Carregar calibração ativa ao abrir
  useEffect(() => {
    if (!isOpen) return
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
      .catch((err) => console.warn('Erro ao ler calibração:', err))
  }, [isOpen])

  // Seleção de itens da OS para compor a etiqueta
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([])
  // Quantidade de etiquetas individual por item (default: a quantidade do item na OS ou 1)
  const [itemQuantities, setItemQuantities] = useState<Record<string, number>>({})

  // Inicializar itens selecionados e suas quantidades quando o modal abrir ou a lista de itens mudar.
  // Conforme solicitação do usuário: "A QUANTIDADE DE ETIQUETAS A SEREM IMPRESSAS SEMPRE TRAZER 1 UND"
  useEffect(() => {
    if (isOpen && items.length > 0) {
      setSelectedItemIds(items.map((it) => it.id))
      const initialQtys: Record<string, number> = {}
      items.forEach((it) => {
        initialQtys[it.id] = 1
      })
      setItemQuantities(initialQtys)
    }
  }, [isOpen, items])

  // Alternar seleção de um item individual
  const handleToggleItem = (itemId: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    )
  }

  // Alterar quantidade individual de etiquetas para um item (0 = não imprime este item)
  const handleItemQuantityChange = (itemId: string, qty: number) => {
    const val = Number.isNaN(qty) ? 0 : Math.max(0, Math.min(9999, Math.floor(qty)))
    setItemQuantities((prev) => ({
      ...prev,
      [itemId]: val,
    }))
  }

  // Selecionar todos / desmarcar todos
  const handleToggleAllItems = () => {
    if (selectedItemIds.length === items.length) {
      setSelectedItemIds([])
    } else {
      setSelectedItemIds(items.map((it) => it.id))
    }
  }

  // Reset do estado de impressão quando o modal fecha — o botão nunca
  // pode ficar travado em spinner (mesmo se a caixa de impressão for
  // cancelada, der erro ou o navegador não disparar afterprint).
  useEffect(() => {
    if (!isOpen) {
      setIsPrinting(false)
      setPrintRequestSeq(0)
      setIsCalibratingSheetActive(false)
    }
  }, [isOpen])

  // Fechar o modal com a tecla ESC
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.code === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  // Carregar templates ao abrir
  useEffect(() => {
    if (!isOpen) return
    let isMounted = true
    setLoading(true)

    getLabelTemplates()
      .then((list) => {
        if (!isMounted) return
        // Ignora modelos com nomes legados se houver
        const effectiveList = list.filter((t) => {
          const lower = (t.name || '').trim().toLowerCase()
          return lower !== 'modelo mrt (100x50)'
        })

        setTemplates(effectiveList)

        // Ajusta a aba inicial com base no targetType e na existência de modelos na pasta
        let initialTab: 'todos' | 'vendas_producao' | 'geral' | 'financeiro' = 'todos'
        if (targetType === 'os') {
          const hasVendasProd = effectiveList.some(
            (t) => (t.destination || 'geral') === 'vendas_producao',
          )
          initialTab = hasVendasProd ? 'vendas_producao' : 'todos'
        }
        setFilterTab(initialTab)

        // Selecionar o mais relevante
        if (suggestedTemplateName) {
          const foundSuggested = effectiveList.find(
            (t) => t.name.trim().toLowerCase() === suggestedTemplateName.trim().toLowerCase(),
          )
          if (foundSuggested) {
            setSelectedTemplateId(foundSuggested.id)
            return
          }
        }

        // Item 4: Verificar se há modelo padrão por finalidade configurado
        const targetDest = targetType === 'os' ? 'vendas_producao' : 'geral'
        const savedDefaultId = getDefaultTemplateForDestination(targetDest)
        if (savedDefaultId) {
          const foundDefault = effectiveList.find((t) => t.id === savedDefaultId)
          if (foundDefault) {
            setSelectedTemplateId(foundDefault.id)
            // Para etiquetas de OS, a orientação é estritamente landscape (horizontal 104,1 x 50,8 mm)
            if (targetType === 'os') {
              if (!orientationTouched) setOrientation('landscape')
            } else if (!orientationTouched) {
              const tplCfg = typeof foundDefault.config === 'object' ? foundDefault.config : {}
              if (tplCfg?.orientation) {
                setOrientation(tplCfg.orientation)
              } else if (tplCfg?.rotation === 90) {
                setOrientation('portrait')
              }
            }
            return
          }
        }

        // Se targetType === 'os', prioriza o modelo oficial da pasta 'vendas_producao'
        // (especialmente o marcado como default / salvo na migração 0.0.193 ou nome OS)
        const candidateList =
          targetType === 'os'
            ? [
                ...effectiveList.filter(
                  (t) => (t.destination || 'geral') === 'vendas_producao' && t.is_default,
                ),
                ...effectiveList.filter(
                  (t) => (t.destination || 'geral') === 'vendas_producao' && !t.is_default,
                ),
                ...effectiveList.filter((t) => (t.destination || 'geral') !== 'vendas_producao'),
              ]
            : effectiveList

        if (candidateList.length > 0) {
          setSelectedTemplateId(candidateList[0].id)
          // Para etiquetas de OS, a orientação é estritamente landscape (horizontal 104,1 x 50,8 mm)
          if (targetType === 'os') {
            if (!orientationTouched) setOrientation('landscape')
          } else if (!orientationTouched) {
            const firstTpl = candidateList[0]
            const tplCfg = typeof firstTpl.config === 'object' ? firstTpl.config : {}
            if (tplCfg?.orientation) {
              setOrientation(tplCfg.orientation)
            } else if (tplCfg?.rotation === 90) {
              setOrientation('portrait')
            }
          }
        }
      })
      .catch((err) => {
        console.warn('Erro ao carregar templates para impressão rápida:', err)
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [isOpen, targetType, suggestedTemplateName, orientationTouched])

  // Lista de templates filtrada pela aba selecionada no modal
  const filteredTemplates = useMemo(() => {
    if (filterTab === 'todos') return templates
    return templates.filter((t) => (t.destination || 'geral') === filterTab)
  }, [templates, filterTab])

  // Template selecionado (pode ser qualquer um carregado, mesmo se mudar a aba)
  const activeTemplate = templates.find((t) => t.id === selectedTemplateId)

  // Configuração para impressão: se for OS com lista expandida, copies é 1 (já que a lista expandida já contém a contagem exata por item)
  // v0.0.675: Etiqueta térmica padrão MRT de 100 x 50 mm (paisagem), largura TOTAL da etiqueta com margens zeradas
  // Para OS, a orientação é estritamente landscape (horizontal) sem rotação (0°).
  const effectiveOrientation = targetType === 'os' ? 'landscape' : orientation
  const activeConfig: LabelConfig = {
    width_mm: targetType === 'os' ? 100 : activeTemplate?.width_mm || 100,
    height_mm: targetType === 'os' ? 50 : activeTemplate?.height_mm || 50,
    marginTop_mm: 0,
    marginBottom_mm: 0,
    marginLeft_mm: 0,
    marginRight_mm: 0,
    rotation: effectiveOrientation === 'portrait' ? 90 : 0,
    orientation: effectiveOrientation,
    copies: targetType === 'os' ? 1 : Math.max(1, Number(copies) || 1),
  }

  const rawElements: LabelElement[] = Array.isArray(activeTemplate?.elements)
    ? (activeTemplate!.elements as LabelElement[])
    : []

  // v0.0.196: Usa os elementos reais do modelo salvo pelo usuário com total fidelidade e mapeamento linear 1:1.
  // Se o modelo estiver completamente vazio (0 elementos), aí sim aplica o fallback estruturado.
  const activeElements: LabelElement[] = useMemo(() => {
    if (targetType === 'os') {
      if (rawElements && rawElements.length > 0) {
        // 0.0.700: modelo da OS só com cabeçalho estático (logo/empresa/endereço)
        // deixava miniatura e impressão sem NENHUM dado da OS — o painel
        // "DADOS QUE SERÃO IMPRESSOS" mostrava tudo, mas o modelo não tinha os
        // campos dinâmicos ({os_numero}, {cliente}…). Anexa as linhas de dados
        // ABAIXO do cabeçalho salvo, preservando tudo que o usuário desenhou.
        const withData = appendOSDataRowsToTemplate(rawElements)
        console.log('[LABEL-OS] elementos ativos para rasterização', {
          template: activeTemplate?.name,
          total: withData.length,
          temDadosDinamicos: hasDynamicLabelTokens(withData),
        })
        return withData
      }
      return buildStructuredOSElements([], 98, 49)
    }
    return rawElements
  }, [targetType, rawElements])

  // Lista de variáveis expandida por etiqueta a ser impressa, respeitando a quantidade individual de cada item
  // e injetando as variáveis sequenciais {sequencial} e {sequencial_total}
  const itemsVariablesList = useMemo(() => {
    const rawBaseVars = { ...defaultVariables }
    if (!rawBaseVars.data || !String(rawBaseVars.data).trim()) {
      rawBaseVars.data = new Date().toLocaleDateString('pt-BR')
    }
    const baseVars = normalizeLabelVariables(rawBaseVars)

    if (targetType !== 'os' || items.length === 0) {
      // Modo item único / produto: multiplica pelas cópias no LabelPrintSheet
      return [
        normalizeLabelVariables({
          ...baseVars,
          sequencial: '1',
          sequencial_total: '1/1',
        }),
      ]
    }

    const selectedItems = items.filter((it) => selectedItemIds.includes(it.id))
    if (selectedItems.length === 0) {
      return [
        normalizeLabelVariables({
          ...baseVars,
          descricao_peca: '',
          qt_pecas: '0 UND',
          codigo: '',
          sequencial: '1',
          sequencial_total: '1/1',
        }),
      ]
    }

    // Itens com quantidade configurada >= 0 (se 0, não gera etiqueta)
    const activeItemsWithQty = selectedItems
      .map((it) => {
        const printQty =
          itemQuantities[it.id] !== undefined ? Math.max(0, Number(itemQuantities[it.id])) : 1
        return { item: it, printQty }
      })
      .filter((entry) => entry.printQty > 0)

    // Se nenhum item selecionado tiver quantidade > 0, retorna lista vazia
    if (activeItemsWithQty.length === 0) {
      return []
    }

    // Calcula o total de etiquetas somando a quantidade dos itens ativos
    const totalCount = activeItemsWithQty.reduce((acc, entry) => acc + entry.printQty, 0)

    const list: Record<string, string>[] = []
    let seq = 1

    activeItemsWithQty.forEach(({ item: it, printQty }) => {
      const itemQt = Number(it.quantity) || 0
      const itemCode = it.code || (it.id ? String(it.id).slice(-8).toUpperCase() : '')

      for (let c = 0; c < printQty; c++) {
        list.push(
          normalizeLabelVariables({
            ...baseVars,
            descricao_peca: it.name || '',
            qt_pecas: itemQt > 0 ? `${itemQt} ${it.unit || 'UND'}` : `0 ${it.unit || 'UND'}`,
            codigo: itemCode,
            sequencial: String(seq),
            sequencial_total: `${seq}/${totalCount}`,
          }),
        )
        seq++
      }
    })

    return list
  }, [defaultVariables, targetType, items, selectedItemIds, itemQuantities])

  // Variáveis para a pré-visualização (miniatura):
  // Exibe os dados reais do 1º item a ser impresso da OS selecionado, totalmente normalizados
  const previewVariables = useMemo(() => {
    if (itemsVariablesList.length > 0) {
      return itemsVariablesList[0]
    }
    const rawVars = { ...defaultVariables }
    if (!rawVars.data || !String(rawVars.data).trim()) {
      rawVars.data = new Date().toLocaleDateString('pt-BR')
    }
    rawVars.sequencial = '1'
    rawVars.sequencial_total = '1/1'
    return normalizeLabelVariables(rawVars)
  }, [itemsVariablesList, defaultVariables])

  // Impressão DIRETA na impressora térmica (sem caminho de PDF): incrementa o
  // seq de pedido e o LabelPrintSheet dispara o window.print() sozinho, só
  // depois de rasterizar e carregar todas as etiquetas no portal de impressão.
  const [printRequestSeq, setPrintRequestSeq] = useState(0)
  const handlePrint = () => {
    if (!activeTemplate) return
    setIsCalibratingSheetActive(false)
    setIsPrinting(true)
    setPrintRequestSeq((s) => s + 1)
  }

  // Imprimir Padrão de Calibração (quadrado de 33mm, réguas e texto fonte 10)
  // v0.0.689: passa pelo MESMO pipeline da impressão normal (printRequestSeq →
  // LabelPrintSheet injeta @page 100mm 50mm margin 0). O window.print() direto
  // imprimia sob o @page A4 global (margens 8/10mm) — o padrão saía comprimido
  // na etiqueta térmica e a régua media errado.
  const handlePrintCalibrationPattern = () => {
    setIsCalibratingSheetActive(true)
    setIsPrintingCalibration(true)
    toast({
      title: 'Gerando Padrão de Calibração...',
      description: 'Imprima na Elgin e meça com régua o quadrado de 33mm e os recuos.',
    })
    setPrintRequestSeq((s) => s + 1)
  }

  // Salvar novas medidas da calibração
  const handleSaveCalibration = async () => {
    const measuredW = parseFloat(measuredWidthInput.replace(',', '.')) || 33
    const measuredH = parseFloat(measuredHeightInput.replace(',', '.')) || 33
    const measuredOffX = parseFloat(measuredOffsetXInput.replace(',', '.')) || 0
    const measuredOffY = parseFloat(measuredOffsetYInput.replace(',', '.')) || 0

    if (measuredW <= 5 || measuredH <= 5) {
      toast({
        title: 'Medida inválida',
        description: 'A largura medida do quadrado de 33mm deve ser maior que 5mm.',
        variant: 'destructive',
      })
      return
    }

    // Fator de compensação: se o papel imprimiu 31mm para um alvo de 33mm,
    // o fator de compensação é 33 / 31 ≈ 1.0645 (amplia em 1.0645x na rasterização).
    // Se mediu offset de +4mm em branco da borda, compensa -4mm para mover à esquerda.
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

    toast({
      title: 'Calibração salva com sucesso!',
      description: `Escala X: ${factorX.toFixed(4)} | Y: ${factorY.toFixed(4)} | Offsets: X ${compOffsetX}mm, Y ${compOffsetY}mm aplicados em toda impressão.`,
    })
  }

  // Ajuste fino de escala horizontal: quando a etiqueta sai pela metade da largura,
  // amplia a escala X pelo fator medido (largura real / largura impressa).
  const handleAdjustScaleX = async () => {
    const realWidth = parseFloat((measuredWidthInput || '').replace(',', '.'))
    if (!realWidth || realWidth <= 10) {
      toast({
        title: 'Medida inválida',
        description: 'Informe a largura real impressa (em mm) para calcular o ajuste.',
        variant: 'destructive',
      })
      return
    }

    const base = calibration.is_active && calibration.scale_x > 0 ? calibration.scale_x : 1.0
    const newScaleX = Number((base * (100 / realWidth)).toFixed(4))

    const updated: LabelCalibrationData = {
      ...calibration,
      scale_x: newScaleX,
      is_active: true,
    }
    await saveCalibration(updated)
    setCalibration(updated)

    toast({
      title: 'Escala X ajustada!',
      description: `Nova escala X: ${newScaleX.toFixed(4)} (etiqueta 100mm ÷ ${realWidth}mm impressos). Imprima novamente para conferir.`,
    })
  }

  // Redefinir calibração para padrão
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
  const selectedCount =
    targetType === 'os' && items.length > 0
      ? items.filter((it) => {
          if (!selectedItemIds.includes(it.id)) return false
          const q = itemQuantities[it.id] !== undefined ? itemQuantities[it.id] : 1
          return q > 0
        }).length
      : 1
  const totalLabelsToPrint =
    targetType === 'os' && items.length > 0
      ? itemsVariablesList.length
      : Math.max(1, Number(copies) || 1)

  const calibrationElements = useMemo(() => buildCalibrationElements(), [])

  // v0.0.685: logo da empresa (company_profile) como fallback das imagens da etiqueta
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!isOpen) return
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
  }, [isOpen])

  return (
    <>
      {/* Componente de impressão injetado na árvore quando ativo.
          Monta ASSIM QUE O MODAL ABRE (não depende do clique em Imprimir):
          ao clicar, a rasterização já está concluída e o disparo é imediato. */}
      {isOpen && (
        <LabelPrintSheet
          config={
            isCalibratingSheetActive
              ? {
                  ...activeConfig,
                  copies: 1,
                  marginLeft_mm: 0,
                  marginTop_mm: 0,
                  width_mm: 100,
                  height_mm: 50,
                }
              : activeConfig
          }
          elements={isCalibratingSheetActive ? calibrationElements : activeElements}
          variables={
            isCalibratingSheetActive ? { os_numero: 'CALIB', cliente: 'TESTE' } : previewVariables
          }
          variablesList={
            isCalibratingSheetActive
              ? [{ os_numero: 'CALIB', cliente: 'TESTE' }]
              : itemsVariablesList
          }
          calibration={calibration}
          skipCalibration={isCalibratingSheetActive}
          companyLogoUrl={companyLogoUrl}
          rotate90Override={rotate90}
          printRequestSeq={printRequestSeq}
          onAfterPrint={() => {
            setIsPrinting(false)
            setIsPrintingCalibration(false)
            setIsCalibratingSheetActive(false)
          }}
        />
      )}

      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="sm:max-w-2xl lg:max-w-3xl max-h-[90vh] overflow-y-auto overflow-x-hidden rounded-3xl p-6 border-[#DCE8D6] bg-white text-[#22301E] w-[calc(100vw-2rem)] sm:w-[calc(100vw-3rem)] lg:w-[calc(100vw-16rem)]">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-2xl font-bold flex items-center gap-2 text-[#22301E]">
              <Printer className="h-6 w-6 text-[#5B8C51]" />
              <span>{title}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">{description}</DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="py-12 text-center">
              <Loader2 className="h-7 w-7 animate-spin mx-auto text-[#5B8C51] mb-2" />
              <p className="text-xs text-[#6E7A68]">Carregando modelos de etiquetas salvos...</p>
            </div>
          ) : templates.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <Tag className="h-10 w-10 text-gray-300 mx-auto" />
              <p className="text-sm font-semibold text-[#22301E]">
                Nenhum modelo de etiqueta encontrado
              </p>
              <p className="text-xs text-[#6E7A68]">
                Acesse o Editor de Etiquetas no menu lateral para criar ou salvar seu primeiro
                modelo.
              </p>
            </div>
          ) : (
            <div className="space-y-4 py-1">
              {/* Seleção do Modelo Salvo com Filtro de Pastas */}
              <div>
                <div className="flex items-center justify-between flex-wrap gap-1 mb-2">
                  <Label className="text-xs font-bold text-[#22301E] uppercase tracking-wider">
                    1. Selecione o Modelo de Etiqueta Salvo
                  </Label>
                  {/* Abas de filtro: Todos / Vendas/Produção / Geral / Financeiro */}
                  <div className="flex items-center gap-1 text-[11px] flex-wrap">
                    <button
                      type="button"
                      onClick={() => setFilterTab('todos')}
                      className={`px-2 py-0.5 rounded-lg font-semibold transition-colors ${
                        filterTab === 'todos'
                          ? 'bg-[#EDF4E9] text-[#2D5A27]'
                          : 'text-gray-500 hover:text-gray-900'
                      }`}
                    >
                      Todos
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterTab('vendas_producao')}
                      className={`px-2 py-0.5 rounded-lg font-semibold transition-colors ${
                        filterTab === 'vendas_producao'
                          ? 'bg-blue-100 text-blue-800 font-bold'
                          : 'text-gray-500 hover:text-gray-900'
                      }`}
                    >
                      Vendas/Produção
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterTab('geral')}
                      className={`px-2 py-0.5 rounded-lg font-semibold transition-colors ${
                        filterTab === 'geral'
                          ? 'bg-[#EDF4E9] text-[#2D5A27]'
                          : 'text-gray-500 hover:text-gray-900'
                      }`}
                    >
                      Geral
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterTab('financeiro')}
                      className={`px-2 py-0.5 rounded-lg font-semibold transition-colors ${
                        filterTab === 'financeiro'
                          ? 'bg-amber-100 text-amber-800 font-bold'
                          : 'text-gray-500 hover:text-gray-900'
                      }`}
                    >
                      Financeiro
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-40 overflow-y-auto p-1">
                  {filteredTemplates.length === 0 ? (
                    <div className="sm:col-span-2 py-4 text-center text-xs text-gray-500 bg-[#FAFCF9] border border-dashed border-[#DCE8D6] rounded-2xl">
                      Nenhum modelo salvo nesta pasta.
                    </div>
                  ) : (
                    filteredTemplates.map((tpl) => {
                      const isSelected = tpl.id === selectedTemplateId
                      const dest = tpl.destination || 'geral'
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setSelectedTemplateId(tpl.id)}
                          className={`p-3 rounded-2xl text-left border transition-all flex items-start gap-2.5 ${
                            isSelected
                              ? 'bg-[#EDF4E9] border-[#5B8C51] text-[#2D5A27] font-semibold shadow-xs'
                              : 'bg-[#FAFCF9] border-[#DCE8D6] text-[#22301E] hover:bg-[#F4F8F2]'
                          }`}
                        >
                          <div
                            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                              isSelected
                                ? 'bg-[#2D5A27] text-white'
                                : 'bg-white text-[#6E7A68] border border-[#DCE8D6]'
                            }`}
                          >
                            {isSelected ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              <Tag className="h-3.5 w-3.5" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold truncate flex items-center gap-1">
                              <span className="truncate">{tpl.name}</span>
                              {dest === 'vendas_producao' && (
                                <span className="text-[9px] bg-blue-100 text-blue-800 px-1 py-0.2 rounded font-bold shrink-0">
                                  Vendas/Prod.
                                </span>
                              )}
                              {dest === 'financeiro' && (
                                <span className="text-[9px] bg-amber-100 text-amber-800 px-1 py-0.2 rounded font-bold shrink-0">
                                  Financeiro
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#6E7A68] mt-0.5">
                              {tpl.width_mm} × {tpl.height_mm} mm ·{' '}
                              {Array.isArray(tpl.elements) ? tpl.elements.length : 0} elementos
                            </div>
                          </div>
                        </button>
                      )
                    })
                  )}
                </div>
              </div>

              {/* SELEÇÃO DE ITENS DA OS (QUANDO TARGET TYPE É OS E HOUVER ITENS) */}
              {targetType === 'os' && items.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-[#FAFCF9] border border-[#DCE8D6] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Layers className="h-4 w-4 text-[#5B8C51]" />
                      <Label className="text-xs font-bold text-[#22301E]">
                        2. Selecionar Peças/Itens da OS para a Etiqueta ({selectedItemIds.length}/
                        {items.length})
                      </Label>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleToggleAllItems}
                      className="h-7 px-2 text-xs text-[#2D5A27] hover:bg-[#EDF4E9] flex items-center gap-1"
                    >
                      {selectedItemIds.length === items.length ? (
                        <>
                          <Square className="h-3.5 w-3.5" />
                          <span>Desmarcar Todos</span>
                        </>
                      ) : (
                        <>
                          <CheckSquare className="h-3.5 w-3.5" />
                          <span>Selecionar Todos</span>
                        </>
                      )}
                    </Button>
                  </div>

                  <p className="text-[11px] text-[#6E7A68]">
                    Marque apenas os itens que você deseja imprimir nesta etiqueta. A descrição,
                    código e quantidade serão recalculados automaticamente:
                  </p>

                  <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-1">
                    {items.map((it, idx) => {
                      const isChecked = selectedItemIds.includes(it.id)
                      const currentItemQty =
                        itemQuantities[it.id] !== undefined ? itemQuantities[it.id] : 1

                      return (
                        <div
                          key={it.id || idx}
                          className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border text-xs transition-colors ${
                            isChecked
                              ? 'bg-[#EDF4E9] border-[#5B8C51] text-[#22301E]'
                              : 'bg-white border-[#DCE8D6] text-[#6E7A68] opacity-75 hover:bg-[#F4F8F2]'
                          }`}
                        >
                          <div
                            className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer"
                            onClick={() => handleToggleItem(it.id)}
                          >
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={() => handleToggleItem(it.id)}
                              className="mt-0.5 data-[state=checked]:bg-[#5B8C51] data-[state=checked]:border-[#5B8C51]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-xs leading-tight line-clamp-2">
                                {it.name}
                              </div>
                              <div className="text-[10px] text-[#6E7A68] mt-0.5">
                                Qtde. na OS: <strong>{it.quantity || 0}</strong> {it.unit || 'UND'}
                                {it.code ? ` · Cód: ${it.code}` : ''}
                              </div>
                            </div>
                          </div>

                          {/* Campo numérico individual: Qtde. de etiquetas deste item */}
                          <div className="shrink-0 flex items-center gap-1.5 pl-2 border-l border-[#DCE8D6]">
                            <div className="text-right">
                              <span className="block text-[10px] font-bold text-[#2D5A27] uppercase">
                                Qtde. Etiquetas
                              </span>
                              <span className="block text-[9px] text-gray-500">deste item</span>
                            </div>
                            <Input
                              type="number"
                              min={0}
                              max={999}
                              disabled={!isChecked}
                              value={currentItemQty}
                              onChange={(e) =>
                                handleItemQuantityChange(it.id, Number(e.target.value))
                              }
                              className="h-8 w-16 text-xs font-bold text-center rounded-lg bg-white border-[#DCE8D6] focus:border-[#5B8C51]"
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Quantidade de Cópias / Resumo do Lote & Dados */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6]">
                <div className="space-y-2 sm:col-span-1">
                  {targetType === 'os' ? (
                    <div>
                      <Label className="text-xs font-bold text-[#22301E]">Total no Lote</Label>
                      <div className="flex items-center gap-2 mt-1 p-2 bg-[#EDF4E9] rounded-xl border border-[#5B8C51]/30">
                        <span className="text-xl font-serif italic font-bold text-[#2D5A27]">
                          {totalLabelsToPrint}
                        </span>
                        <div className="leading-tight text-[11px] text-[#2D5A27]">
                          <strong>etiqueta{totalLabelsToPrint > 1 ? 's' : ''}</strong>
                          <span className="block text-[10px] text-gray-500">
                            ({selectedCount} peça{selectedCount > 1 ? 's' : ''})
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <Label className="text-xs font-bold text-[#22301E]">
                        Quantidade de Cópias
                      </Label>
                      <div className="flex items-center gap-1.5 mt-1">
                        <Input
                          type="number"
                          min={1}
                          max={999}
                          value={copies}
                          onChange={(e) => setCopies(Math.max(1, Number(e.target.value) || 1))}
                          className="h-10 text-sm font-bold text-center rounded-xl bg-white border-[#DCE8D6]"
                        />
                        <span className="text-xs font-semibold text-[#6E7A68]">etiquetas</span>
                      </div>
                    </div>
                  )}

                  {/* Orientação de Impressão: Vertical / Horizontal */}
                  <div>
                    <Label className="text-[11px] font-bold text-[#22301E] block mb-1">
                      Orientação de Impressão
                    </Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSetOrientation('landscape')}
                        className={`py-1.5 px-2 rounded-xl text-xs font-semibold border transition-all ${
                          orientation === 'landscape'
                            ? 'bg-[#EDF4E9] border-[#5B8C51] text-[#2D5A27]'
                            : 'bg-white border-[#DCE8D6] text-gray-600 hover:bg-[#F4F8F2]'
                        }`}
                      >
                        Horizontal
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetOrientation('portrait')}
                        className={`py-1.5 px-2 rounded-xl text-xs font-semibold border transition-all ${
                          orientation === 'portrait'
                            ? 'bg-[#EDF4E9] border-[#5B8C51] text-[#2D5A27]'
                            : 'bg-white border-[#DCE8D6] text-gray-600 hover:bg-[#F4F8F2]'
                        }`}
                      >
                        Vertical
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-1 sm:col-span-2 text-xs">
                  <Label className="text-xs font-bold text-[#22301E]">
                    Dados que serão impressos:
                  </Label>
                  <div className="bg-white p-2.5 rounded-xl border border-[#DCE8D6] text-[11px] text-[#445240] space-y-0.5 max-h-28 overflow-y-auto font-mono">
                    {targetType === 'os' ? (
                      <>
                        <div className="text-[10px] text-[#5B8C51] font-bold pb-0.5 flex items-center justify-between">
                          <span>
                            Mostrando dados da 1ª etiqueta ({selectedCount} item(ns),{' '}
                            {totalLabelsToPrint} etiqueta(s)):
                          </span>
                          <span className="text-[#2D5A27] bg-[#EDF4E9] px-1 rounded">
                            Seq: {previewVariables.sequencial || '1'} (
                            {previewVariables.sequencial_total || '1/1'})
                          </span>
                        </div>
                        <div>
                          <strong>OS nº:</strong> {previewVariables.os_numero || '-'} ·{' '}
                          <strong>Data OS:</strong> {previewVariables.data || '-'}
                        </div>
                        <div>
                          <strong>Cliente:</strong> {previewVariables.cliente || '-'}
                        </div>
                        <div>
                          <strong>Vendedor:</strong> {previewVariables.vendedor || '-'} ·{' '}
                          <strong>Proposta:</strong> {previewVariables.proposta || '-'}
                        </div>
                        <div>
                          <strong>OC/PC:</strong> {previewVariables.oc || '(em branco)'} ·{' '}
                          <strong>Cód:</strong> {previewVariables.codigo || '(em branco)'}
                        </div>
                        <div>
                          <strong>Qt. Peças:</strong> {previewVariables.qt_pecas || '0 UND'}
                        </div>
                        <div className="truncate">
                          <strong>Descrição:</strong>{' '}
                          {previewVariables.descricao_peca || '(nenhum item selecionado)'}
                        </div>
                        <div>
                          <strong>Sequencial:</strong> {previewVariables.sequencial || '1'} ·{' '}
                          <strong>Seq. Total:</strong> {previewVariables.sequencial_total || '1/1'}
                        </div>
                        {previewVariables.campo_1 && (
                          <div>
                            <strong>Campo 1:</strong> {previewVariables.campo_1}
                          </div>
                        )}
                        {previewVariables.campo_2 && (
                          <div>
                            <strong>Campo 2:</strong> {previewVariables.campo_2}
                          </div>
                        )}
                        {previewVariables.campo_3 && (
                          <div>
                            <strong>Campo 3:</strong> {previewVariables.campo_3}
                          </div>
                        )}
                        {previewVariables.campo_extra_1 && (
                          <div>
                            <strong>Campo Extra 1:</strong> {previewVariables.campo_extra_1}
                          </div>
                        )}
                        {previewVariables.campo_extra_2 && (
                          <div>
                            <strong>Campo Extra 2:</strong> {previewVariables.campo_extra_2}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <div>
                          <strong>Código:</strong> {previewVariables.codigo || '-'} ·{' '}
                          <strong>Data:</strong> {previewVariables.data || '-'}
                        </div>
                        <div>
                          <strong>Descrição:</strong> {previewVariables.descricao || '-'}
                        </div>
                        <div>
                          <strong>Preço:</strong> R$ {previewVariables.preco || '0,00'}
                        </div>
                        {previewVariables.cliente && (
                          <div>
                            <strong>Cliente:</strong> {previewVariables.cliente}
                          </div>
                        )}
                        <div>
                          <strong>Sequencial:</strong> {previewVariables.sequencial || '1'}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Mini Pré-Visualização Compacta (Mostra o 1º item selecionado a ser impresso) */}
              {activeTemplate && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[#22301E]">Miniatura da Etiqueta:</span>
                      {targetType === 'os' && items.length > 0 && (
                        <span className="text-[10px] text-[#3F6B37] font-semibold bg-[#EDF4E9] px-1.5 py-0.2 rounded">
                          1º Item da OS
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#6E7A68] bg-[#EDF4E9] px-2 py-0.5 rounded-md font-semibold text-[#3F6B37]">
                      {activeConfig.width_mm} × {activeConfig.height_mm} mm
                    </span>
                  </div>
                  {/* v0.0.692: container maior (max-h-72 com rolagem) e miniatura
                      maior (290px) — o cabeçalho (logo + razão social) deixou de
                      ser cortado e as letras ficam legíveis; proporção 100×50 intacta */}
                  <div className="p-3 bg-[#EBF0E8] rounded-2xl flex items-center justify-center overflow-x-hidden overflow-y-auto max-h-72 border border-[#DCE8D6] w-full max-w-full min-w-0">
                    {/* v0.0.677: miniatura rasterizada 1:1 pelo MESMO caminho da impressão
                        (canvas 800×400, auto-fit de nomes) — o que se vê é o que sai no papel */}
                    <LabelPreviewCanvas
                      elements={activeElements}
                      variables={previewVariables}
                      config={activeConfig}
                      calibration={calibration}
                      companyLogoUrl={companyLogoUrl}
                      maxHeightPx={290}
                    />
                  </div>
                </div>
              )}

              {/* BLOCO C: CALIBRAÇÃO GUIADA POR RÉGUA */}
              <div className="p-3.5 rounded-2xl bg-[#F4F8F2] border border-[#CDE0C7] space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Sliders className="h-4 w-4 text-[#2D5A27]" />
                    <span className="text-xs font-bold text-[#22301E]">
                      Calibração de Impressão por Régua (Elgin L42 Pro)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowCalibrationBlock(!showCalibrationBlock)}
                      className="text-xs font-semibold text-[#2D5A27] hover:underline"
                    >
                      {showCalibrationBlock ? 'Ocultar ajustes' : 'Ajustar Régua / Escala'}
                    </button>
                  </div>
                </div>

                {/* Status atual da calibração */}
                <div className="flex items-center justify-between flex-wrap gap-2 text-[11px] bg-white p-2.5 rounded-xl border border-[#DCE8D6]">
                  <div className="flex items-center gap-2 text-[#2D5A27] font-semibold">
                    <Crosshair className="h-4 w-4 text-[#5B8C51] shrink-0" />
                    <span>
                      Calibração ativa: Escala X{' '}
                      <strong className="font-mono">
                        {calibration.is_active ? calibration.scale_x.toFixed(4) : '1.0000'}
                      </strong>{' '}
                      · Escala Y{' '}
                      <strong className="font-mono">
                        {calibration.is_active ? calibration.scale_y.toFixed(4) : '1.0000'}
                      </strong>{' '}
                      · Offsets X{' '}
                      <strong className="font-mono">
                        {calibration.is_active ? (calibration.offset_x_mm || 0).toFixed(1) : '0.0'}
                        mm
                      </strong>
                      , Y{' '}
                      <strong className="font-mono">
                        {calibration.is_active ? (calibration.offset_y_mm || 0).toFixed(1) : '0.0'}
                        mm
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleResetCalibration}
                      className="h-6 px-2 text-[10px] text-gray-600 hover:text-red-700 hover:bg-red-50 flex items-center gap-1"
                      title="Restaurar calibração padrão calibrada (Elgin L42)"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Redefinir</span>
                    </Button>
                  </div>
                </div>
                {/* Formulário expandido de medição com régua */}
                {showCalibrationBlock && (
                  <div className="space-y-3 pt-1 border-t border-[#DCE8D6]">
                    <div className="text-[11px] text-[#445240] leading-snug">
                      <strong>Como calibrar em 3 passos:</strong>
                      <ol className="list-decimal ml-4 mt-1 space-y-0.5 text-gray-700">
                        <li>
                          Clique em <strong>Imprimir Padrão de Calibração</strong> abaixo para
                          imprimir uma etiqueta de teste com um quadrado de 33mm.
                        </li>
                        <li>
                          Com uma régua milimetrada, meça o quadrado no papel impresso e a distância
                          da margem esquerda.
                        </li>
                        <li>
                          Informe os valores medidos nos campos abaixo e clique em{' '}
                          <strong>Aplicar e Salvar Calibração</strong>. O sistema compensará
                          automaticamente o tamanho na impressão.
                        </li>
                      </ol>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 min-w-0">
                      <div className="min-w-0">
                        <Label className="text-[10px] font-bold text-gray-700 block mb-0.5">
                          Largura medida (alvo 33mm)
                        </Label>
                        <div className="flex items-center gap-1 min-w-0 w-full">
                          <Input
                            type="text"
                            value={measuredWidthInput}
                            onChange={(e) => setMeasuredWidthInput(e.target.value)}
                            placeholder="ex: 22"
                            className="h-8 min-w-0 w-full text-xs font-mono font-bold text-center bg-white"
                          />
                          <span className="text-[10px] text-gray-500 shrink-0">mm</span>
                        </div>
                      </div>

                      <div className="min-w-0">
                        <Label className="text-[10px] font-bold text-gray-700 block mb-0.5">
                          Altura medida (alvo 33mm)
                        </Label>
                        <div className="flex items-center gap-1 min-w-0 w-full">
                          <Input
                            type="text"
                            value={measuredHeightInput}
                            onChange={(e) => setMeasuredHeightInput(e.target.value)}
                            placeholder="ex: 22"
                            className="h-8 min-w-0 w-full text-xs font-mono font-bold text-center bg-white"
                          />
                          <span className="text-[10px] text-gray-500 shrink-0">mm</span>
                        </div>
                      </div>

                      <div className="min-w-0">
                        <Label className="text-[10px] font-bold text-gray-700 block mb-0.5">
                          Recuo da borda esquerda
                        </Label>
                        <div className="flex items-center gap-1 min-w-0 w-full">
                          <Input
                            type="text"
                            value={measuredOffsetXInput}
                            onChange={(e) => setMeasuredOffsetXInput(e.target.value)}
                            placeholder="ex: 0 ou 10"
                            className="h-8 min-w-0 w-full text-xs font-mono font-bold text-center bg-white"
                          />
                          <span className="text-[10px] text-gray-500 shrink-0">mm</span>
                        </div>
                      </div>

                      <div className="min-w-0">
                        <Label className="text-[10px] font-bold text-gray-700 block mb-0.5">
                          Recuo do topo
                        </Label>
                        <div className="flex items-center gap-1 min-w-0 w-full">
                          <Input
                            type="text"
                            value={measuredOffsetYInput}
                            onChange={(e) => setMeasuredOffsetYInput(e.target.value)}
                            placeholder="ex: 0"
                            className="h-8 min-w-0 w-full text-xs font-mono font-bold text-center bg-white"
                          />
                          <span className="text-[10px] text-gray-500 shrink-0">mm</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handlePrintCalibrationPattern}
                        disabled={isPrintingCalibration}
                        className="h-8 rounded-xl border-[#5B8C51] text-[#2D5A27] text-xs font-bold flex items-center gap-1.5 bg-white"
                      >
                        {isPrintingCalibration ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Printer className="h-3.5 w-3.5 text-[#5B8C51]" />
                        )}
                        <span>1. Imprimir Padrão de Calibração</span>
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        onClick={handleSaveCalibration}
                        className="h-8 rounded-xl bg-[#2D5A27] hover:bg-[#20401C] text-white text-xs font-bold"
                      >
                        2. Aplicar e Salvar Calibração
                      </Button>
                    </div>

                    {/* Correção rápida de largura: etiqueta saindo pela metade da horizontal */}
                    <div className="flex items-center gap-2 flex-wrap rounded-xl bg-white border border-amber-300 p-2">
                      <span className="text-[11px] text-[#445240] leading-snug flex-1 min-w-[200px]">
                        <strong>Etiqueta saindo pela metade da largura?</strong> Meça a largura
                        impressa do padrão (ex: 50mm de 100mm) e clique em corrigir — o sistema
                        amplia a escala X automaticamente.
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAdjustScaleX}
                        className="h-7 rounded-xl border-amber-500 text-amber-700 text-[11px] font-bold flex items-center gap-1 bg-white"
                      >
                        <Maximize2 className="h-3 w-3" />
                        <span>Corrigir largura pela régua</span>
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* Rotação 90° (Elgin L42 Pro, papel 2×4" vertical) — desligável para teste */}
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAFDF9] border border-[#8FB887]/40 text-[11px] text-[#445240]">
                <Info className="h-4 w-4 text-[#5B8C51] shrink-0" />
                <span className="flex-1 min-w-[220px]">
                  <strong>Rotação 90° ligada:</strong> no papel 2×4 a etiqueta sai em retrato
                  (50×100 mm) com o conteúdo girado — gire a etiqueta ao remover da impressora para
                  ler correto.
                </span>
                <Button
                  type="button"
                  variant={rotate90 ? 'default' : 'outline'}
                  size="sm"
                  onClick={handleToggleRotate90}
                  className={
                    rotate90
                      ? 'h-7 rounded-xl bg-[#2D5A27] hover:bg-[#20401C] text-white text-[10px] font-bold flex items-center gap-1 shrink-0'
                      : 'h-7 rounded-xl border-[#DCE8D6] text-[#6E7A68] text-[10px] font-bold flex items-center gap-1 bg-white shrink-0'
                  }
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>{rotate90 ? 'Rotação 90°: ON' : 'Rotação 90°: OFF'}</span>
                </Button>
              </div>
            </div>
          )}

          <DialogFooter className="flex flex-row items-center justify-between sm:justify-between w-full pt-3 border-t border-[#F0F5EE] flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="rounded-xl text-xs border-[#DCE8D6] shrink-0"
            >
              Fechar
            </Button>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                type="button"
                onClick={handlePrint}
                disabled={loading || !activeTemplate || isPrinting}
                className="h-10 px-5 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs sm:text-sm font-bold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2"
              >
                {isPrinting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Printer className="h-4 w-4" />
                )}
                <span>Imprimir ({totalLabelsToPrint})</span>
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
