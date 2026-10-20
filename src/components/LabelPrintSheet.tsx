import React from 'react'
import { LabelElementRenderer } from './LabelElementRenderer'
import type { LabelConfig, LabelElement } from '@/services/labelTemplates'

interface LabelPrintSheetProps {
  config: LabelConfig
  elements: LabelElement[]
  variables: Record<string, string>
}

export const LabelPrintSheet: React.FC<LabelPrintSheetProps> = ({
  config,
  elements,
  variables,
}) => {
  const copiesCount = Math.max(1, config.copies || 1)
  const copiesArray = Array.from({ length: copiesCount })

  // Largura e altura em mm
  const widthMm = config.width_mm || 50
  const heightMm = config.height_mm || 25
  const isRotated = config.rotation === 90

  // Se rotação 90º for aplicada na página inteira ou no conteúdo da etiqueta
  // Para impressoras térmicas tipo Elgin L42 Pro Full, configurar o tamanho da página via @page com as dimensões exatas:
  const pageWidth = isRotated ? `${heightMm}mm` : `${widthMm}mm`
  const pageHeight = isRotated ? `${widthMm}mm` : `${heightMm}mm`

  return (
    <>
      <style>{`
        @media screen {
          .label-print-root {
            display: none !important;
          }
        }
        @media print {
          /* Esconder todo o resto do site e zerar margens do documento */
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            width: ${pageWidth} !important;
            height: ${pageHeight} !important;
            background: #ffffff !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden;
          }
          .label-print-root, .label-print-root * {
            visibility: visible;
          }
          .label-print-root {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            display: block !important;
            background: #ffffff !important;
            width: ${pageWidth} !important;
          }
          @page {
            size: ${pageWidth} ${pageHeight};
            margin: 0mm !important;
          }
          .label-print-page {
            page-break-after: always;
            break-after: page;
            page-break-inside: avoid;
            break-inside: avoid;
            margin: 0 !important;
            padding: 0;
            width: ${widthMm}mm;
            height: ${heightMm}mm;
            position: relative;
            overflow: hidden;
            background: #ffffff !important;
            box-sizing: border-box;
          }
          .label-print-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>

      <div className="label-print-root">
        {copiesArray.map((_, index) => (
          <div
            key={index}
            className="label-print-page"
            style={{
              width: `${widthMm}mm`,
              height: `${heightMm}mm`,
              paddingTop: `${config.marginTop_mm || 0}mm`,
              paddingBottom: `${config.marginBottom_mm || 0}mm`,
              paddingLeft: `${config.marginLeft_mm || 0}mm`,
              paddingRight: `${config.marginRight_mm || 0}mm`,
              transform: isRotated ? 'rotate(90deg)' : 'none',
              transformOrigin: 'top left',
            }}
          >
            {elements.map((el) => (
              <div
                key={el.id}
                style={{
                  position: 'absolute',
                  left: `${(config.marginLeft_mm || 0) + el.x_mm}mm`,
                  top: `${(config.marginTop_mm || 0) + el.y_mm}mm`,
                  width: `${el.width_mm}mm`,
                  height: `${el.height_mm}mm`,
                  transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                }}
              >
                <LabelElementRenderer element={el} variables={variables} isPreview={false} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}
