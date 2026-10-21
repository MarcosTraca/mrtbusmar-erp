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
import {
  Printer,
  Tag,
  Loader2,
  Info,
  Check,
  CheckSquare,
  Square,
  Layers,
  FileCode,
  Copy,
  Download,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import {
  getLabelTemplates,
  type LabelTemplateModel,
  type LabelConfig,
  type LabelElement,
} from '@/services/labelTemplates'
import { LabelPrintSheet } from './LabelPrintSheet'
import { LabelElementRenderer } from './LabelElementRenderer'
import {
  getDefaultLabelSize,
  getDefaultTemplateForDestination,
  normalizeLabelVariables,
  buildStructuredOSElements,
} from '@/lib/labelUtils'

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
              setOrientation('landscape')
            } else {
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

        // Se targetType === 'os', tenta priorizar um modelo da pasta 'vendas_producao'
        const candidateList =
          targetType === 'os'
            ? [
                ...effectiveList.filter((t) => (t.destination || 'geral') === 'vendas_producao'),
                ...effectiveList.filter((t) => (t.destination || 'geral') !== 'vendas_producao'),
              ]
            : effectiveList

        if (candidateList.length > 0) {
          setSelectedTemplateId(candidateList[0].id)
          // Para etiquetas de OS, a orientação é estritamente landscape (horizontal 104,1 x 50,8 mm)
          if (targetType === 'os') {
            setOrientation('landscape')
          } else {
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
  }, [isOpen, targetType, suggestedTemplateName])

  // Lista de templates filtrada pela aba selecionada no modal
  const filteredTemplates = useMemo(() => {
    if (filterTab === 'todos') return templates
    return templates.filter((t) => (t.destination || 'geral') === filterTab)
  }, [templates, filterTab])

  // Template selecionado (pode ser qualquer um carregado, mesmo se mudar a aba)
  const activeTemplate = templates.find((t) => t.id === selectedTemplateId)

  // Configuração para impressão: se for OS com lista expandida, copies é 1 (já que a lista expandida já contém a contagem exata por item)
  // v0.0.186: Área útil imprimível de 98 x 49 mm na folha de 104,1 x 50,8 mm com margens zeradas
  // Para OS, a orientação é estritamente landscape (horizontal) sem rotação (0°).
  const effectiveOrientation = targetType === 'os' ? 'landscape' : orientation
  const activeConfig: LabelConfig = {
    width_mm: targetType === 'os' ? 98 : activeTemplate?.width_mm || 98,
    height_mm: targetType === 'os' ? 49 : activeTemplate?.height_mm || 49,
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

  // Para etiquetas de Ordem de Serviço (targetType === 'os'):
  // Garante que QUALQUER modelo salvo, ao receber os dados da OS, apresente
  // o cabeçalho no topo (logo/razão social) e as informações completas da OS
  // logo abaixo (nº OS, data, cliente, vendedor, proposta, OC/PC, código, descrição, quantidade)
  // de forma compacta e 100% legível na área útil 98 x 49 mm.
  const activeElements: LabelElement[] = useMemo(() => {
    if (targetType === 'os') {
      return buildStructuredOSElements(rawElements, 98, 49)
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

  // Acionar impressão direta
  const handlePrint = () => {
    if (!activeTemplate) return
    setIsPrinting(true)
    // Aguardar tempo hábil para renderização do Portal, QR Codes e imagens no DOM
    setTimeout(() => {
      window.print()
      setIsPrinting(false)
    }, 400)
  }

  // Geração e Download ZPL II para Elgin L42 Pro / BarTender
  const [isGeneratingZpl, setIsGeneratingZpl] = useState(false)
  const [showZplInstructions, setShowZplInstructions] = useState(false)

  const handleDownloadZpl = async () => {
    setIsGeneratingZpl(true)
    try {
      const { generateBatchZpl, downloadZplFile } = await import('@/lib/zplGenerator')
      const zplCode = await generateBatchZpl(activeElements, itemsVariablesList, activeConfig)
      const fileName =
        targetType === 'os'
          ? `etiquetas_os_${defaultVariables.os_numero || 'lote'}.zpl`
          : `etiquetas_${defaultVariables.codigo || 'lote'}.zpl`
      downloadZplFile(zplCode, fileName)
      toast({
        title: 'Arquivo ZPL gerado com sucesso!',
        description: `Arquivo pronto com ${itemsVariablesList.length} etiqueta(s) para Elgin L42 Pro.`,
      })
      setShowZplInstructions(true)
    } catch (err) {
      console.error('Erro ao gerar ZPL:', err)
      toast({
        title: 'Erro ao gerar ZPL',
        description: 'Não foi possível gerar os comandos da etiqueta.',
        variant: 'destructive',
      })
    } finally {
      setIsGeneratingZpl(false)
    }
  }

  const handleCopyZpl = async () => {
    try {
      const { generateBatchZpl, copyZplToClipboard } = await import('@/lib/zplGenerator')
      const zplCode = await generateBatchZpl(activeElements, itemsVariablesList, activeConfig)
      const ok = await copyZplToClipboard(zplCode)
      if (ok) {
        toast({
          title: 'Código ZPL copiado!',
          description: 'Comandos ZPL copiados para a área de transferência.',
        })
        setShowZplInstructions(true)
      } else {
        throw new Error('Falha ao copiar')
      }
    } catch (err) {
      console.error('Erro ao copiar ZPL:', err)
      toast({
        title: 'Erro ao copiar',
        description: 'Não foi possível copiar o código ZPL.',
        variant: 'destructive',
      })
    }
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

  return (
    <>
      {/* Componente de impressão injetado na árvore quando ativo */}
      {isOpen && activeTemplate && (
        <LabelPrintSheet
          config={activeConfig}
          elements={activeElements}
          variables={previewVariables}
          variablesList={itemsVariablesList}
        />
      )}

      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 border-[#DCE8D6] bg-white text-[#22301E]">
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
                        onClick={() => setOrientation('landscape')}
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
                        onClick={() => setOrientation('portrait')}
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
                  <div className="p-3 bg-[#EBF0E8] rounded-2xl flex items-center justify-center overflow-auto max-h-56 border border-[#DCE8D6]">
                    <div
                      style={{
                        width: `${activeConfig.width_mm * 3.78}px`,
                        height: `${activeConfig.height_mm * 3.78}px`,
                        backgroundColor: '#ffffff',
                        position: 'relative',
                        boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
                        outline: '1px solid #5B8C51',
                        overflow: 'hidden',
                        boxSizing: 'border-box',
                        flexShrink: 0,
                      }}
                    >
                      {activeElements.map((el) => {
                        const previewScale = 3.78
                        return (
                          <div
                            key={el.id}
                            style={{
                              position: 'absolute',
                              left: `${el.x_mm * previewScale}px`,
                              top: `${el.y_mm * previewScale}px`,
                              width: `${el.width_mm * previewScale}px`,
                              height: `${el.height_mm * previewScale}px`,
                              transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                              boxSizing: 'border-box',
                              overflow: 'hidden',
                            }}
                          >
                            <LabelElementRenderer
                              element={el}
                              variables={previewVariables}
                              scale={previewScale}
                              isPreview={true}
                            />
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Painel ZPL II Direto para Elgin L42 Pro / BarTender */}
              <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50/60 dark:from-emerald-950/20 dark:to-teal-950/20 border border-emerald-200 dark:border-emerald-800/40 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                      <FileCode className="h-4 w-4 text-emerald-600" />
                      Impressão ZPL II (Elgin L42 Pro / BarTender)
                    </span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded-md">
                      Recomendado
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleCopyZpl}
                      className="h-7 px-2.5 text-xs rounded-lg border-emerald-600 text-emerald-800 hover:bg-emerald-100/50"
                      title="Copiar código ZPL"
                    >
                      <Copy className="h-3 w-3 mr-1" />
                      Copiar ZPL
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleDownloadZpl}
                      disabled={isGeneratingZpl}
                      className="h-7 px-3 text-xs rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center gap-1 shadow-2xs"
                    >
                      {isGeneratingZpl ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Download className="h-3 w-3" />
                      )}
                      <span>Baixar .ZPL</span>
                    </Button>
                  </div>
                </div>

                <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                  Gera o arquivo ZPL puro com dimensões exatas de 104,1 × 50,8 mm (830 × 406 dots em
                  203 dpi), sem perdas de escala do navegador ou conflitos de driver.
                </p>

                {showZplInstructions && (
                  <div className="p-2.5 bg-white/80 dark:bg-black/20 rounded-xl border border-emerald-200 text-[11px] text-slate-700 dark:text-slate-300 space-y-1">
                    <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                      💡 Como enviar para a Elgin L42 Pro:
                    </p>
                    <ul className="list-disc list-inside space-y-0.5 text-[10.5px]">
                      <li>
                        <strong>No BarTender / UltraLite:</strong> Abra o arquivo baixado ou copie e
                        cole para impressão direta.
                      </li>
                      <li>
                        <strong>Via Prompt de Comando (Windows):</strong> Com a Elgin compartilhada
                        na rede, digite:
                        <code className="block bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-[10px] mt-0.5 font-mono">
                          copy /b etiqueta.zpl \\localhost\Elgin_L42
                        </code>
                      </li>
                      <li>
                        <strong>Arrastando:</strong> Arraste o arquivo baixado para a fila da
                        impressora Elgin no Windows.
                      </li>
                    </ul>
                  </div>
                )}
              </div>

              {/* Dica da impressora */}
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAFDF9] border border-[#8FB887]/40 text-[11px] text-[#445240]">
                <Info className="h-4 w-4 text-[#5B8C51] shrink-0" />
                <span>
                  O botão "Imprimir no Navegador" usa a caixa de diálogo padrão do Windows. Se o
                  driver alterar a orientação ou tamanho, utilize o botão{' '}
                  <strong>ZPL (Elgin)</strong> acima para resultado 100% fiel.
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="flex flex-row items-center justify-between sm:justify-between w-full pt-3 border-t border-[#F0F5EE] flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="rounded-xl text-xs border-[#DCE8D6]"
            >
              Fechar
            </Button>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                type="button"
                onClick={handleDownloadZpl}
                disabled={loading || !activeTemplate || isGeneratingZpl}
                className="h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-800 hover:from-emerald-800 hover:to-teal-900 text-white text-xs sm:text-sm font-bold shadow-xs flex items-center gap-1.5"
              >
                <FileCode className="h-4 w-4 text-emerald-200" />
                <span>Imprimir via ZPL (Elgin)</span>
              </Button>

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
                <span>Navegador ({totalLabelsToPrint})</span>
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
