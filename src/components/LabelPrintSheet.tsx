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

  // Geometria física da folha térmica definida pelo usuário (v0.0.186 / v0.0.187):
  // Papel físico Elgin L42: 104,1 mm x 50,8 mm (paisagem natural, largura > altura).
  // Área útil imprimível de dados: 98,0 mm x 49,0 mm.
  // Margens da etiqueta zeradas na folha @page.
  // IMPORTANTE: Para a Elgin L42 e impressoras de bobina térmica com etiqueta de 104,1mm x 50,8mm,
  // a folha DEVE ser estritamente paisagem (104.1mm de largura x 50.8mm de altura)
  // sem qualquer rotação no pipeline de impressão, garantindo que o texto saia
  // horizontal (legível de frente) ao longo dos 104,1mm.
  const isPortrait = config.orientation === 'portrait'

  // Papel físico (@page): 104,1mm de largura x 50,8mm de altura em paisagem
  const paperPhysicalWidthMm = isPortrait ? 50.8 : 104.1
  const paperPhysicalHeightMm = isPortrait ? 104.1 : 50.8

  const pageWidth = `${paperPhysicalWidthMm}mm`
  const pageHeight = `${paperPhysicalHeightMm}mm`

  // Regra @page size canônica: '104.1mm 50.8mm landscape'
  const pageSizeRule = isPortrait
    ? `${pageWidth} ${pageHeight} portrait`
    : `${pageWidth} ${pageHeight} landscape`

  // Área útil delimitada (98 x 49 mm em paisagem; 49 x 98 mm em retrato):
  const usableWidthMm = isPortrait ? 49.0 : 98.0
  const usableHeightMm = isPortrait ? 98.0 : 49.0

  // Largura e altura do canvas configuradas no modelo/editor:
  const rawModelWidth = config.width_mm || usableWidthMm
  const rawModelHeight = config.height_mm || usableHeightMm

  // Fator de escala do renderizador para impressão:
  // 1 mm no padrão CSS (96 DPI) é 3.779527559... px (~3.78 px/mm).
  // Mantemos a compensação de escala já calibrada na v0.0.184/v0.0.186 (PRINT_SCALE_FACTOR 1.5):
  // fonte 10 = ~3mm impressos; 33mm = 33mm real.
  const printScale = 3.78
  const PRINT_SCALE_FACTOR = 1.5

  // Calcula os limites reais de abrangência de todos os elementos (bounding box)
  // para garantir que NADA transborde os 98mm x 49mm da área útil
  const maxElementRightMm = elements.reduce((acc, el) => {
    const r = (Number(el.x_mm) || 0) + (Number(el.width_mm) || 0)
    return Math.max(acc, r)
  }, 0)
  const maxElementBottomMm = elements.reduce((acc, el) => {
    const b = (Number(el.y_mm) || 0) + (Number(el.height_mm) || 0)
    return Math.max(acc, b)
  }, 0)

  // Largura e altura efetivas considerando dimensões nominais e bounding box real
  const effectiveContentWidthMm = Math.max(rawModelWidth, maxElementRightMm)
  const effectiveContentHeightMm = Math.max(rawModelHeight, maxElementBottomMm)

  // Enquadramento automático para que todo o conteúdo caiba estritamente
  // dentro da área útil de 98mm x 49mm, sem cortar nada.
  // Se qualquer elemento ou dimensão do modelo ultrapassar 98x49mm, reduz proporcionalmente até caber
  const fitScale = Math.min(
    1.0,
    usableWidthMm / Math.max(1, effectiveContentWidthMm),
    usableHeightMm / Math.max(1, effectiveContentHeightMm),
  )

  // Margem da etiqueta zerada: o conteúdo é centralizado/posicionado dentro do papel físico
  // respeitando a área útil de 98x49 mm (com folga nas bordas físicas da folha de 104,1 x 50,8 mm):
  const physicalOffsetX = Math.max(0, (paperPhysicalWidthMm - usableWidthMm) / 2)
  const physicalOffsetY = Math.max(0, (paperPhysicalHeightMm - usableHeightMm) / 2)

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
          size: ${pageSizeRule} !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        @media print {
          /* Reseta margens e paddings de raiz do navegador para eliminar qualquer recuo */
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            outline: 0 !important;
            width: ${pageWidth} !important;
            height: auto !important;
            min-height: 0 !important;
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
            position: relative !important;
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
            overflow: hidden !important;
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
              overflow: 'hidden',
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
                width: `${paperPhysicalWidthMm / PRINT_SCALE_FACTOR}mm`,
                height: `${paperPhysicalHeightMm / PRINT_SCALE_FACTOR}mm`,
                transform: `scale(${PRINT_SCALE_FACTOR})`,
                transformOrigin: 'top left',
              }}
            >
              {/* Posicionamento estrito dentro da área útil de 98x49mm (escalada para não ultrapassar o papel físico), com margens da etiqueta zeradas */}
              <div
                className="label-print-usable-area"
                style={{
                  position: 'absolute',
                  left: `${(physicalOffsetX + (config.marginLeft_mm || 0)) / PRINT_SCALE_FACTOR}mm`,
                  top: `${(physicalOffsetY + (config.marginTop_mm || 0)) / PRINT_SCALE_FACTOR}mm`,
                  width: `${usableWidthMm}mm`,
                  height: `${usableHeightMm}mm`,
                  boxSizing: 'border-box',
                  overflow: 'hidden',
                  transform: `scale(${fitScale / PRINT_SCALE_FACTOR})`,
                  transformOrigin: 'top left',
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
            </div>{' '}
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
