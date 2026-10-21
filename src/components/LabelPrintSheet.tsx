import React from 'react'
import { createPortal } from 'react-dom'
import { LabelElementRenderer } from './LabelElementRenderer'
import type { LabelConfig, LabelElement } from '@/services/labelTemplates'
import { normalizeLabelVariables } from '@/lib/labelUtils'

interface LabelPrintSheetProps {
  config: LabelConfig
  elements: LabelElement[]
  variables?: Record<string, string>
  variablesList?: Record<string, string>[]
}

export const LabelPrintSheet: React.FC<LabelPrintSheetProps> = ({
  config,
  elements,
  variables = {},
  variablesList,
}) => {
  const copiesCount = Math.max(1, config.copies || 1)
  // Se variablesList for fornecido (ex.: um registro por item da OS), imprime para cada item
  const rawList: Record<string, string>[] =
    variablesList && variablesList.length > 0 ? variablesList : [variables]

  const effectiveList: Record<string, string>[] = rawList.map((v) => normalizeLabelVariables(v))

  // Monta as páginas a serem impressas (itens da OS × cópias configuradas)
  const printPages: { itemIndex: number; copyIndex: number; vars: Record<string, string> }[] = []
  effectiveList.forEach((itemVars, itemIndex) => {
    // Se variablesList foi passado com múltiplas entradas, cada entrada já representa 1 etiqueta (com sequencial já pré-calculado)
    const multiplier = variablesList && variablesList.length > 1 ? 1 : copiesCount
    for (let c = 0; c < multiplier; c++) {
      printPages.push({ itemIndex, copyIndex: c, vars: itemVars })
    }
  })

  // Largura e altura em mm configuradas no modelo/editor (padrão 97 x 50 mm Elgin L42)
  const rawWidthMm = config.width_mm || 97
  const rawHeightMm = config.height_mm || 50

  // Se o usuário selecionou orientação 'portrait' (retrato), a página deve ter width <= height.
  // Se selecionou 'landscape' (paisagem), a página deve ter width >= height.
  // Caso não informado, respeita a proporção natural das medidas (rawWidthMm vs rawHeightMm).
  let effectiveWidthMm = rawWidthMm
  let effectiveHeightMm = rawHeightMm

  if (config.orientation === 'portrait') {
    // Retrato: largura menor que altura
    const minDim = Math.min(rawWidthMm, rawHeightMm)
    const maxDim = Math.max(rawWidthMm, rawHeightMm)
    effectiveWidthMm = minDim
    effectiveHeightMm = maxDim
  } else if (config.orientation === 'landscape') {
    // Paisagem: largura maior que altura
    const minDim = Math.min(rawWidthMm, rawHeightMm)
    const maxDim = Math.max(rawWidthMm, rawHeightMm)
    effectiveWidthMm = maxDim
    effectiveHeightMm = minDim
  }

  // A dimensão física da folha térmica e da página @page:
  // Corresponde 1:1 à orientação e tamanho configurados, sem rotação CSS adicional
  const pageWidth = `${effectiveWidthMm}mm`
  const pageHeight = `${effectiveHeightMm}mm`

  // Fator de escala do renderizador para impressão:
  // 1 mm no padrão CSS (96 DPI) é 3.779527559... px (~3.78 px/mm).
  // Usamos exatamente a mesma escala para garantir fidelidade 1:1 com o canvas do editor.
  // Na impressora térmica Elgin L42, o driver/spooler aplica um fator de ~0,67 (33mm vira 22mm e fonte 10 vira 2mm).
  // Aplicamos a compensação exata de 1.5x (33 / 22 = 1.5) para que o que está no editor com X mm
  // saia exatamente com X mm na régua física (escala 1:1 real), e fonte 10 renderize ~3mm de altura.
  // Além disso, aplicamos o deslocamento padrão de 2,5mm para a direita (margem esquerda).
  const printScale = 3.78
  const PRINT_SCALE_FACTOR = 1.5 // 33mm / 22mm = 1.5x para escala 1:1 real
  const PRINT_OFFSET_X_MM = 2.5 // Deslocamento de 2.5mm à direita

  const content = (
    <>
      <style>{`
        @media screen {
          .label-print-root {
            display: none !important;
            visibility: hidden !important;
          }
        }
        @page {
          size: ${pageWidth} ${pageHeight} !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        @media print {
          /* Reseta margens e paddings de raiz do navegador para eliminar recuo/offset vertical de 12mm */
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            outline: 0 !important;
            width: ${pageWidth} !important;
            height: ${pageHeight} !important;
            min-height: 0 !important;
            max-height: ${pageHeight} !important;
            background: #ffffff !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            transform: none !important;
          }
          /* Oculta o app React inteiro (#root) que contém a página e o modal */
          #root {
            display: none !important;
          }
          /* Oculta qualquer elemento solto de tela */
          header, aside, nav, footer, button, .print\\:hidden, [role="dialog"], [role="region"], [data-radix-portal] {
            display: none !important;
          }
          /* .label-print-root fica como filho direto de document.body via Portal */
          .label-print-root {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            outline: 0 !important;
            display: block !important;
            visibility: visible !important;
            background: #ffffff !important;
            width: ${pageWidth} !important;
            box-sizing: border-box !important;
            transform: none !important;
          }
          .label-print-root * {
            visibility: visible !important;
          }
          .label-print-page {
            page-break-after: always;
            break-after: page;
            page-break-inside: avoid;
            break-inside: avoid;
            margin: 0 !important;
            padding: 0 !important;
            width: ${pageWidth} !important;
            height: ${pageHeight} !important;
            min-width: ${pageWidth} !important;
            max-width: ${pageWidth} !important;
            min-height: ${pageHeight} !important;
            max-height: ${pageHeight} !important;
            position: relative !important;
            overflow: visible !important;
            background: #ffffff !important;
            box-sizing: border-box !important;
            transform: none !important;
          }
          .label-print-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>

      <div className="label-print-root">
        {printPages.map((page, index) => (
          <div
            key={`${page.itemIndex}-${page.copyIndex}-${index}`}
            className="label-print-page"
            style={{
              width: pageWidth,
              height: pageHeight,
              margin: 0,
              padding: 0,
              position: 'relative',
              overflow: 'visible',
              boxSizing: 'border-box',
              transform: 'none',
            }}
          >
            {/* Camada com escala 1:1 real compensada (1.5x) para térmica Elgin L42 */}
            <div
              className="label-print-scale-wrapper"
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: pageWidth,
                height: pageHeight,
                transform: `scale(${PRINT_SCALE_FACTOR})`,
                transformOrigin: 'top left',
              }}
            >
              {/* Deslocamento de 2.5mm para a direita (margem esquerda do conteúdo impresso) */}
              <div
                className="label-print-offset-wrapper"
                style={{
                  position: 'absolute',
                  left: `${PRINT_OFFSET_X_MM + (config.marginLeft_mm || 0)}mm`,
                  top: `${config.marginTop_mm || 0}mm`,
                  width: pageWidth,
                  height: pageHeight,
                }}
              >
                {elements.map((el) => (
                  <div
                    key={el.id}
                    style={{
                      position: 'absolute',
                      left: `${el.x_mm}mm`,
                      top: `${el.y_mm}mm`,
                      width: `${el.width_mm}mm`,
                      height: `${el.height_mm}mm`,
                      transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                      boxSizing: 'border-box',
                      overflow: 'hidden',
                    }}
                  >
                    <LabelElementRenderer
                      element={el}
                      variables={page.vars}
                      scale={printScale}
                      isPreview={false}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  )

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body)
  }

  return content
}
