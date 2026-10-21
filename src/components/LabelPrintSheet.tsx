import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { LabelConfig, LabelElement } from '@/services/labelTemplates'
import { normalizeLabelVariables } from '@/lib/labelUtils'
import { rasterizeLabelBatch } from '@/lib/labelRasterizer'

import type { LabelCalibrationData } from '@/services/labelCalibration'

interface LabelPrintSheetProps {
  config: LabelConfig
  elements: LabelElement[]
  variables?: Record<string, string>
  variablesList?: Record<string, string>[]
  calibration?: LabelCalibrationData
  skipCalibration?: boolean
}

/**
 * Pipeline de Impressão 1:1 Estilo BarTender:
 * Rasteriza as etiquetas no Canvas exatamente na geometria nativa do cabeçote Elgin L42 Pro
 * (832 x 406 dots a 203 DPI = 104,1 x 50,8 mm) e imprime o bitmap resultante ocupando
 * 100% da folha física com margens zeradas. Evita qualquer reescalonamento, rotação ou corte
 * do motor de renderização HTML do navegador.
 */
export const LabelPrintSheet: React.FC<LabelPrintSheetProps> = ({
  config,
  elements,
  variables = {},
  variablesList,
  calibration,
  skipCalibration,
}) => {
  const [renderedImages, setRenderedImages] = useState<string[]>([])

  const copiesCount = Math.max(1, config.copies || 1)
  const rawList: Record<string, string>[] =
    variablesList && variablesList.length > 0 ? variablesList : [variables]

  const effectiveList: Record<string, string>[] = rawList.map((v) => normalizeLabelVariables(v))

  // Monta as páginas a serem impressas (itens da OS × cópias configuradas)
  const printPagesVars: Record<string, string>[] = []
  effectiveList.forEach((itemVars) => {
    const multiplier = variablesList && variablesList.length > 1 ? 1 : copiesCount
    for (let c = 0; c < multiplier; c++) {
      printPagesVars.push(itemVars)
    }
  })

  // Geometria física da folha térmica:
  // Papel físico Elgin L42: 104,1 mm x 50,8 mm (paisagem natural, largura > altura).
  const isPortrait = config.orientation === 'portrait'
  const paperPhysicalWidthMm = isPortrait ? 50.8 : 104.1
  const paperPhysicalHeightMm = isPortrait ? 104.1 : 50.8

  const pageWidth = `${paperPhysicalWidthMm}mm`
  const pageHeight = `${paperPhysicalHeightMm}mm`
  const pageSizeRule = `${pageWidth} ${pageHeight}`

  // Rasterização assíncrona para PNG nativo
  useEffect(() => {
    let isCancelled = false
    if (!elements || elements.length === 0 || printPagesVars.length === 0) {
      setRenderedImages([])
      return
    }

    rasterizeLabelBatch(elements, printPagesVars, config, {
      calibration,
      skipCalibration,
    })
      .then((images) => {
        if (!isCancelled) {
          setRenderedImages(images)
        }
      })
      .catch((err) => {
        console.error('Erro ao rasterizar etiquetas para impressão:', err)
      })

    return () => {
      isCancelled = true
    }
  }, [
    elements,
    printPagesVars.length,
    JSON.stringify(printPagesVars),
    config.orientation,
    config.marginLeft_mm,
    config.marginTop_mm,
    JSON.stringify(calibration),
    skipCalibration,
  ])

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
          margin: 0mm !important;
          padding: 0mm !important;
        }
        @media print {
          /* Reseta margens e paddings de raiz do navegador para eliminar qualquer recuo e manter escala 1:1 exata */
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            outline: 0 !important;
            width: ${pageWidth} !important;
            height: ${pageHeight} !important;
            min-width: ${pageWidth} !important;
            max-width: ${pageWidth} !important;
            min-height: ${pageHeight} !important;
            max-height: ${pageHeight} !important;
            background: #ffffff !important;
            overflow: hidden !important;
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
            min-width: ${pageWidth} !important;
            max-width: ${pageWidth} !important;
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
            border: 0 !important;
            outline: 0 !important;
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
          /* Imagem com dimensões estritamente fixas em mm (sem width 100% ou max-width que permita reescala) */
          .label-print-bitmap {
            display: block !important;
            width: ${pageWidth} !important;
            height: ${pageHeight} !important;
            min-width: ${pageWidth} !important;
            max-width: ${pageWidth} !important;
            min-height: ${pageHeight} !important;
            max-height: ${pageHeight} !important;
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            outline: 0 !important;
            object-fit: fill !important;
            image-rendering: -webkit-optimize-contrast !important;
            image-rendering: crisp-edges !important;
            transform: none !important;
          }
        }
      `}</style>

      <div className="label-print-root">
        {renderedImages.map((dataUrl, index) => (
          <div
            key={index}
            className="label-print-page"
            style={{
              width: pageWidth,
              height: pageHeight,
              minWidth: pageWidth,
              maxWidth: pageWidth,
              minHeight: pageHeight,
              maxHeight: pageHeight,
              margin: 0,
              padding: 0,
              position: 'relative',
              overflow: 'hidden',
              boxSizing: 'border-box',
              transform: 'none',
            }}
          >
            {/* Bitmap rasterizado 1:1 nativo da Elgin L42 Pro */}
            <img
              src={dataUrl}
              alt={`Etiqueta ${index + 1}`}
              className="label-print-bitmap"
              style={{
                width: pageWidth,
                height: pageHeight,
                minWidth: pageWidth,
                maxWidth: pageWidth,
                minHeight: pageHeight,
                maxHeight: pageHeight,
                display: 'block',
                margin: 0,
                padding: 0,
                objectFit: 'fill',
              }}
            />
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
