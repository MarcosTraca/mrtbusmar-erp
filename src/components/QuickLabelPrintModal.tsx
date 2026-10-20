import React, { useState, useEffect } from 'react'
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
import { Printer, Tag, Loader2, FileText, Copy, Info, Check } from 'lucide-react'
import {
  getLabelTemplates,
  type LabelTemplateModel,
  type LabelConfig,
  type LabelElement,
} from '@/services/labelTemplates'
import {
  MRT_OS_LABEL_TEMPLATE_NAME,
  MRT_OS_LABEL_CONFIG,
  buildMrtOsLabelElements,
} from '@/services/mrtOsLabelTemplate'
import { LabelPrintSheet } from './LabelPrintSheet'
import { LabelElementRenderer } from './LabelElementRenderer'

export interface QuickLabelPrintModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  description?: string
  defaultVariables: Record<string, string>
  targetType?: 'item' | 'os'
  suggestedTemplateName?: string
}

export const QuickLabelPrintModal: React.FC<QuickLabelPrintModalProps> = ({
  isOpen,
  onClose,
  title = 'Imprimir Etiqueta',
  description = 'Escolha um modelo salvo, defina o número de cópias e imprima diretamente.',
  defaultVariables,
  targetType = 'item',
  suggestedTemplateName,
}) => {
  const [templates, setTemplates] = useState<LabelTemplateModel[]>([])
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('')
  const [copies, setCopies] = useState<number>(1)
  const [loading, setLoading] = useState<boolean>(false)
  const [isPrinting, setIsPrinting] = useState<boolean>(false)

  // Carregar templates ao abrir
  useEffect(() => {
    if (!isOpen) return
    let isMounted = true
    setLoading(true)

    getLabelTemplates()
      .then((list) => {
        if (!isMounted) return
        let effectiveList = [...list]

        // Se a lista não tiver o template MRT OS e targetType for 'os', assegurar que existe em memória
        if (targetType === 'os') {
          const hasMrt = effectiveList.some(
            (t) => t.name.trim().toLowerCase() === MRT_OS_LABEL_TEMPLATE_NAME.toLowerCase(),
          )
          if (!hasMrt) {
            const fallbackMrt: LabelTemplateModel = {
              id: 'local_mrt_os',
              name: MRT_OS_LABEL_TEMPLATE_NAME,
              width_mm: MRT_OS_LABEL_CONFIG.width_mm,
              height_mm: MRT_OS_LABEL_CONFIG.height_mm,
              elements: buildMrtOsLabelElements(),
              config: MRT_OS_LABEL_CONFIG,
              created: new Date().toISOString(),
              updated: new Date().toISOString(),
              collectionId: '',
              collectionName: 'label_templates',
            }
            effectiveList = [fallbackMrt, ...effectiveList]
          }
        }

        setTemplates(effectiveList)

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

        if (targetType === 'os') {
          const mrt = effectiveList.find(
            (t) => t.name.trim().toLowerCase() === MRT_OS_LABEL_TEMPLATE_NAME.toLowerCase(),
          )
          if (mrt) {
            setSelectedTemplateId(mrt.id)
            return
          }
        }

        if (effectiveList.length > 0) {
          setSelectedTemplateId(effectiveList[0].id)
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

  // Template selecionado
  const activeTemplate = templates.find((t) => t.id === selectedTemplateId)

  // Configuração para impressão
  const activeConfig: LabelConfig = {
    width_mm: activeTemplate?.width_mm || 100,
    height_mm: activeTemplate?.height_mm || 50,
    marginTop_mm:
      typeof activeTemplate?.config === 'object' &&
      activeTemplate.config?.marginTop_mm !== undefined
        ? Number(activeTemplate.config.marginTop_mm)
        : 0,
    marginBottom_mm:
      typeof activeTemplate?.config === 'object' &&
      activeTemplate.config?.marginBottom_mm !== undefined
        ? Number(activeTemplate.config.marginBottom_mm)
        : 0,
    marginLeft_mm:
      typeof activeTemplate?.config === 'object' &&
      activeTemplate.config?.marginLeft_mm !== undefined
        ? Number(activeTemplate.config.marginLeft_mm)
        : 0,
    marginRight_mm:
      typeof activeTemplate?.config === 'object' &&
      activeTemplate.config?.marginRight_mm !== undefined
        ? Number(activeTemplate.config.marginRight_mm)
        : 0,
    rotation:
      typeof activeTemplate?.config === 'object' && activeTemplate.config?.rotation === 90 ? 90 : 0,
    copies: Math.max(1, Number(copies) || 1),
  }

  const activeElements: LabelElement[] = Array.isArray(activeTemplate?.elements)
    ? (activeTemplate!.elements as LabelElement[])
    : []

  // Acionar impressão direta
  const handlePrint = () => {
    if (!activeTemplate) return
    setIsPrinting(true)
    setTimeout(() => {
      window.print()
      setIsPrinting(false)
    }, 150)
  }

  return (
    <>
      {/* Componente de impressão injetado na árvore quando ativo */}
      {isOpen && activeTemplate && (
        <LabelPrintSheet
          config={activeConfig}
          elements={activeElements}
          variables={defaultVariables}
        />
      )}

      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-2xl rounded-3xl p-6 border-[#DCE8D6] bg-white text-[#22301E]">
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
              {/* Seleção do Modelo Salvo */}
              <div>
                <Label className="text-xs font-bold text-[#22301E] uppercase tracking-wider block mb-2">
                  1. Selecione o Modelo de Etiqueta Salvo
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto p-1">
                  {templates.map((tpl) => {
                    const isSelected = tpl.id === selectedTemplateId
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
                          <div className="text-xs font-bold truncate">{tpl.name}</div>
                          <div className="text-[11px] text-[#6E7A68] mt-0.5">
                            {tpl.width_mm} × {tpl.height_mm} mm ·{' '}
                            {Array.isArray(tpl.elements) ? tpl.elements.length : 0} elementos
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Quantidade de Cópias & Dados */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6]">
                <div className="space-y-1 sm:col-span-1">
                  <Label className="text-xs font-bold text-[#22301E]">Quantidade de Cópias</Label>
                  <div className="flex items-center gap-1.5">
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

                <div className="space-y-1 sm:col-span-2 text-xs">
                  <Label className="text-xs font-bold text-[#22301E]">
                    Dados que serão impressos:
                  </Label>
                  <div className="bg-white p-2.5 rounded-xl border border-[#DCE8D6] text-[11px] text-[#445240] space-y-0.5 max-h-20 overflow-y-auto font-mono">
                    {targetType === 'os' ? (
                      <>
                        <div>
                          <strong>OS nº:</strong> {defaultVariables.os_numero || '-'} ·{' '}
                          <strong>Vendedor:</strong> {defaultVariables.vendedor || '-'}
                        </div>
                        <div>
                          <strong>Cliente:</strong> {defaultVariables.cliente || '-'}
                        </div>
                        <div>
                          <strong>Resp. Pedido:</strong>{' '}
                          {defaultVariables.responsavel_pedido ||
                            defaultVariables.solicitante ||
                            '-'}
                        </div>
                        {defaultVariables.campo_1 && (
                          <div>
                            <strong>Campo 1:</strong> {defaultVariables.campo_1}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <div>
                          <strong>Código:</strong> {defaultVariables.codigo || '-'}
                        </div>
                        <div>
                          <strong>Descrição:</strong> {defaultVariables.descricao || '-'}
                        </div>
                        <div>
                          <strong>Preço:</strong> R$ {defaultVariables.preco || '0,00'}
                        </div>
                        {defaultVariables.cliente && (
                          <div>
                            <strong>Cliente:</strong> {defaultVariables.cliente}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Mini Pré-Visualização Compacta */}
              {activeTemplate && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#22301E]">Miniatura da Etiqueta:</span>
                    <span className="text-[11px] text-[#6E7A68] bg-[#EDF4E9] px-2 py-0.5 rounded-md font-semibold text-[#3F6B37]">
                      {activeConfig.width_mm} × {activeConfig.height_mm} mm
                    </span>
                  </div>
                  <div className="p-3 bg-[#EBF0E8] rounded-2xl flex items-center justify-center overflow-auto max-h-44 border border-[#DCE8D6]">
                    <div
                      style={{
                        width: `${activeConfig.width_mm * 2.8}px`,
                        height: `${activeConfig.height_mm * 2.8}px`,
                        backgroundColor: '#ffffff',
                        position: 'relative',
                        boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
                        outline: '1px solid #5B8C51',
                        overflow: 'hidden',
                      }}
                    >
                      {activeElements.map((el) => (
                        <div
                          key={el.id}
                          style={{
                            position: 'absolute',
                            left: `${el.x_mm * 2.8}px`,
                            top: `${el.y_mm * 2.8}px`,
                            width: `${el.width_mm * 2.8}px`,
                            height: `${el.height_mm * 2.8}px`,
                          }}
                        >
                          <LabelElementRenderer
                            element={el}
                            variables={defaultVariables}
                            scale={2.8}
                            isPreview={true}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Dica da impressora */}
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAFDF9] border border-[#8FB887]/40 text-[11px] text-[#445240]">
                <Info className="h-4 w-4 text-[#5B8C51] shrink-0" />
                <span>
                  A impressão usa o driver do sistema operacional configurado para a sua impressora
                  térmica (Elgin L42 Pro Full, Zebra, Argox, etc.).
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="flex flex-row items-center justify-between sm:justify-between w-full pt-3 border-t border-[#F0F5EE]">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="rounded-xl text-xs border-[#DCE8D6]"
            >
              Cancelar
            </Button>

            <Button
              type="button"
              onClick={handlePrint}
              disabled={loading || !activeTemplate || isPrinting}
              className="h-10 px-6 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs sm:text-sm font-bold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2"
            >
              {isPrinting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Printer className="h-4 w-4" />
              )}
              <span>Imprimir Etiqueta ({copies}x)</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
