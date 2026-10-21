import React, { useEffect, useRef, useState } from 'react'
import JsBarcode from 'jsbarcode'
import QRCode from 'qrcode'
import type { LabelElement } from '@/services/labelTemplates'

interface LabelRendererProps {
  element: LabelElement
  variables: Record<string, string>
  scale?: number // fator de escala px/mm
  isPreview?: boolean
}

export const LabelElementRenderer: React.FC<LabelRendererProps> = ({
  element,
  variables,
  scale = 3.78, // ~96 DPI: 1 mm ~ 3.78px
  isPreview = false,
}) => {
  const barcodeRef = useRef<SVGSVGElement | null>(null)
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('')

  // Interpolação de variáveis: {codigo}, {descricao}, {preco}, {cliente}
  const resolveContent = (text: string): string => {
    if (!text) return ''
    let result = text
    Object.entries(variables).forEach(([key, val]) => {
      const regex = new RegExp(`\\{${key}\\}`, 'gi')
      result = result.replace(regex, val || '')
    })
    return result
  }

  const resolved = resolveContent(element.content)

  // Gerar código de barras
  useEffect(() => {
    if (element.type === 'barcode' && barcodeRef.current) {
      const codeValue = resolved.trim() || '12345678'
      try {
        JsBarcode(barcodeRef.current, codeValue, {
          format: element.barcodeFormat || 'CODE128',
          displayValue: element.displayValue !== false,
          fontSize: Math.max(10, Math.round((element.fontSize || 10) * 1.2)),
          margin: 0,
          width: 1.5,
          height: Math.max(20, Math.round(element.height_mm * scale * 0.55)),
        })
      } catch (err) {
        console.warn('Erro ao renderizar código de barras:', err)
      }
    }
  }, [
    element.type,
    element.barcodeFormat,
    element.displayValue,
    element.fontSize,
    element.height_mm,
    resolved,
    scale,
  ])

  // Gerar QR Code
  useEffect(() => {
    if (element.type === 'qrcode') {
      const qrValue = resolved.trim() || 'https://mrtbusmar.com.br'
      QRCode.toDataURL(qrValue, {
        margin: 1,
        width: Math.max(64, Math.round(Math.min(element.width_mm, element.height_mm) * scale)),
      })
        .then((url) => {
          setQrCodeDataUrl(url)
        })
        .catch((err) => {
          console.warn('Erro ao gerar QR Code:', err)
        })
    }
  }, [element.type, element.width_mm, element.height_mm, resolved, scale])

  const widthPx = element.width_mm * scale
  const heightPx = element.height_mm * scale

  if (element.type === 'text') {
    const hasBorder = Boolean(element.borderWidth_px && element.borderWidth_px > 0)
    const borderStyle = hasBorder
      ? `${element.borderWidth_px}px solid ${element.borderColor || '#000000'}`
      : 'none'

    return (
      <div
        style={{
          width: isPreview ? `${widthPx}px` : `${element.width_mm}mm`,
          height: isPreview ? `${heightPx}px` : `${element.height_mm}mm`,
          fontSize: isPreview
            ? `${(element.fontSize || 10) * 1.33}px`
            : `${element.fontSize || 10}pt`,
          fontFamily: element.fontFamily || 'Arial, sans-serif',
          fontWeight: element.fontWeight || 'normal',
          fontStyle: element.fontStyle || 'normal',
          textDecoration: element.textDecoration || 'none',
          textAlign: element.textAlign || 'left',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          lineHeight: '1.15',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          color: '#000000',
          border: borderStyle,
          boxSizing: 'border-box',
          padding: hasBorder ? '1px 3px' : '0',
        }}
      >
        {resolved ||
          (isPreview ? (
            <span className="opacity-40 italic font-normal text-xs">{'{Texto}'}</span>
          ) : (
            ''
          ))}
      </div>
    )
  }

  if (element.type === 'barcode') {
    return (
      <div
        style={{
          width: isPreview ? `${widthPx}px` : `${element.width_mm}mm`,
          height: isPreview ? `${heightPx}px` : `${element.height_mm}mm`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        <svg
          ref={barcodeRef}
          style={{
            maxWidth: '100%',
            maxHeight: '100%',
            objectFit: 'contain',
          }}
        />
      </div>
    )
  }

  if (element.type === 'qrcode') {
    return (
      <div
        style={{
          width: isPreview ? `${widthPx}px` : `${element.width_mm}mm`,
          height: isPreview ? `${heightPx}px` : `${element.height_mm}mm`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {qrCodeDataUrl ? (
          <img
            src={qrCodeDataUrl}
            alt="QR Code"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
            }}
          />
        ) : (
          <div className="text-[9px] text-gray-400">QR Code</div>
        )}
      </div>
    )
  }

  if (element.type === 'image') {
    // Solicitação: a imagem da etiqueta tem que vir retângulo com cantos arredondados (raio de 2 mm por padrão)
    const imageRadiusMm = element.borderRadius_mm !== undefined ? element.borderRadius_mm : 2
    const imageRadiusCss = isPreview ? `${imageRadiusMm * scale}px` : `${imageRadiusMm}mm`

    return (
      <div
        style={{
          width: isPreview ? `${widthPx}px` : `${element.width_mm}mm`,
          height: isPreview ? `${heightPx}px` : `${element.height_mm}mm`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          borderRadius: imageRadiusCss,
        }}
      >
        {element.imageData ? (
          <img
            src={element.imageData}
            alt="Imagem Etiqueta"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              borderRadius: imageRadiusCss,
            }}
          />
        ) : (
          <div
            className="text-[10px] text-gray-400 italic flex items-center justify-center border border-dashed border-gray-300 w-full h-full"
            style={{ borderRadius: imageRadiusCss }}
          >
            Sem imagem
          </div>
        )}
      </div>
    )
  }

  if (element.type === 'rectangle' || element.type === 'square' || element.type === 'oblong') {
    // Cálculo do border radius
    let calculatedRadius: string
    if (element.type === 'oblong') {
      // Oblongo padrão: pílula arredondada completa se não especificado ou raio alto
      const autoRadius = Math.min(element.width_mm, element.height_mm) / 2
      const radiusMm = element.borderRadius_mm !== undefined ? element.borderRadius_mm : autoRadius
      calculatedRadius = isPreview ? `${radiusMm * scale}px` : `${radiusMm}mm`
    } else {
      const radiusMm = element.borderRadius_mm || 0
      calculatedRadius = isPreview ? `${radiusMm * scale}px` : `${radiusMm}mm`
    }

    const bWidthMm = element.borderWidth_mm !== undefined ? element.borderWidth_mm : 0.5
    const bColor = element.borderColor || '#000000'
    const bStyle = element.borderStyle || (bWidthMm > 0 ? 'solid' : 'none')
    const fill = element.fillColor || 'transparent'

    const borderCss =
      bWidthMm > 0 && bStyle !== 'none'
        ? `${isPreview ? Math.max(1, Math.round(bWidthMm * scale)) : bWidthMm}px ${bStyle} ${bColor}`
        : 'none'

    return (
      <div
        style={{
          width: isPreview ? `${widthPx}px` : `${element.width_mm}mm`,
          height: isPreview ? `${heightPx}px` : `${element.height_mm}mm`,
          backgroundColor: fill,
          borderRadius: calculatedRadius,
          border: borderCss,
          boxSizing: 'border-box',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {resolved && (
          <span
            style={{
              fontSize: isPreview
                ? `${(element.fontSize || 9) * 1.33}px`
                : `${element.fontSize || 9}pt`,
              fontFamily: element.fontFamily || 'Arial, sans-serif',
              fontWeight: element.fontWeight || 'normal',
              fontStyle: element.fontStyle || 'normal',
              textDecoration: element.textDecoration || 'none',
              color: '#000000',
              padding: '2px',
              textAlign: element.textAlign || 'center',
            }}
          >
            {resolved}
          </span>
        )}
      </div>
    )
  }

  return null
}
