import JsBarcode from 'jsbarcode'
import QRCode from 'qrcode'
import type { LabelElement, LabelConfig } from '@/services/labelTemplates'
import { resolveLabelContent } from '@/lib/labelUtils'
import { getLocalCalibration, type LabelCalibrationData } from '@/services/labelCalibration'

/**
 * Dimensões físicas e resolução padrão da etiqueta MRT 100 x 50 mm (paisagem):
 * 100 mm x 50 mm a 203 DPI (8 dots/mm) = 800 x 400 pixels (dots)
 * Escala 1:1 — 1 mm do layout = 8 dots no canvas (ratio 2:1 da etiqueta).
 */
export const ELGIN_DOTS_PER_MM = 8.0 // 203 DPI / 25.4 mm
export const LABEL_WIDTH_MM = 100.0
export const LABEL_HEIGHT_MM = 50.0
export const ELGIN_CANVAS_WIDTH = 800 // 100 mm x 8 dots/mm
export const ELGIN_CANVAS_HEIGHT = 400 // 50 mm x 8 dots/mm

export interface RasterizeOptions {
  widthDots?: number
  heightDots?: number
  usableWidthMm?: number
  usableHeightMm?: number
  targetType?: 'os' | 'item' | 'generic'
  calibration?: LabelCalibrationData
  skipCalibration?: boolean
}

/**
 * Carrega uma imagem a partir de DataURL ou URL
 */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = (e) => reject(e)
    img.src = src
  })
}

/**
 * Quebra texto em múltiplas linhas respeitando largura máxima em pixels
 */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ')
  const lines: string[] = []
  let currentLine = ''

  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    const testLine = currentLine ? `${currentLine} ${word}` : word
    const metrics = ctx.measureText(testLine)
    if (metrics.width > maxWidth && currentLine) {
      lines.push(currentLine)
      currentLine = word
    } else {
      currentLine = testLine
    }
  }
  if (currentLine) {
    lines.push(currentLine)
  }
  return lines
}

/**
 * Rasteriza uma única etiqueta diretamente em um HTMLCanvasElement
 * com resolução 1:1 exata para a etiqueta térmica 100 x 50 mm (800 x 400 dots a 8 dots/mm).
 */
export async function rasterizeLabelToCanvas(
  elements: LabelElement[],
  variables: Record<string, string>,
  config: LabelConfig,
  options: RasterizeOptions = {},
): Promise<HTMLCanvasElement> {
  const isPortrait = config.orientation === 'portrait'

  // Dimensões exatas em dots da etiqueta 100 x 50 mm:
  // Paisagem (landscape natural): 800 x 400 dots (100 x 50 mm a 203 DPI = 8 dots/mm) — ratio 2:1
  // Retrato (portrait): 400 x 800 dots
  const totalWidthDots = isPortrait ? ELGIN_CANVAS_HEIGHT : ELGIN_CANVAS_WIDTH
  const totalHeightDots = isPortrait ? ELGIN_CANVAS_WIDTH : ELGIN_CANVAS_HEIGHT

  const canvas = document.createElement('canvas')
  canvas.width = totalWidthDots
  canvas.height = totalHeightDots
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) {
    throw new Error('Falha ao obter contexto 2D do canvas')
  }

  // Fundo 100% branco térmico limpo
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, totalWidthDots, totalHeightDots)

  // Desativa suavização excessiva para manter logo e fontes nítidas no cabeçote térmico
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  // CALIBRAÇÃO GUIADA POR RÉGUA:
  // Fatores de compensação calculados a partir da medição do usuário no papel físico:
  // Se o navegador ou driver Elgin encolhe (ex: 33mm sai com 22mm, fator = 33/22 = 1.50),
  // desenhamos o canvas ampliado por scale_x / scale_y para que a saída física no papel fique exatamente 1:1.
  // Deslocamento: subtrai o offset medido em mm para aproximar a imagem da borda real.
  const calib = options.skipCalibration ? null : options.calibration || getLocalCalibration()

  const calibScaleX = calib && calib.is_active && calib.scale_x > 0 ? calib.scale_x : 1.0
  const calibScaleY = calib && calib.is_active && calib.scale_y > 0 ? calib.scale_y : 1.0
  const calibOffsetXmm = calib && calib.is_active ? calib.offset_x_mm || 0 : 0
  const calibOffsetYmm = calib && calib.is_active ? calib.offset_y_mm || 0 : 0

  // Margens de configuração (se houver) + compensação de offset de calibração.
  // O offset salvo é negativo quando precisa puxar o conteúdo para a esquerda/topo:
  // ex: offset_x_mm = -4mm, offset_y_mm = -14mm.
  // Somando diretamente ao marginLeft_mm/marginTop_mm:
  // 0 + (-4mm) = -4mm => desloca 4mm para a esquerda.
  // 0 + (-14mm) = -14mm => desloca 14mm para cima.
  const offsetXmm = (Number(config.marginLeft_mm) || 0) + calibOffsetXmm
  const offsetYmm = (Number(config.marginTop_mm) || 0) + calibOffsetYmm

  const offsetXDots = Math.round(offsetXmm * ELGIN_DOTS_PER_MM)
  const offsetYDots = Math.round(offsetYmm * ELGIN_DOTS_PER_MM)

  // Renderizar cada elemento
  for (const el of elements) {
    if (!el) continue

    // Mapeamento linear direto mm * 8 dots com fatores de calibração aplicados
    const baseXMm = Number(el.x_mm) || 0
    const baseYMm = Number(el.y_mm) || 0
    const baseWMm = Number(el.width_mm) || 0
    const baseHMm = Number(el.height_mm) || 0

    // Coordenadas em dots escaladas pela calibração
    const xDots = offsetXDots + Math.round(baseXMm * ELGIN_DOTS_PER_MM * calibScaleX)
    const yDots = offsetYDots + Math.round(baseYMm * ELGIN_DOTS_PER_MM * calibScaleY)
    const wDots = Math.max(1, Math.round(baseWMm * ELGIN_DOTS_PER_MM * calibScaleX))
    const hDots = Math.max(1, Math.round(baseHMm * ELGIN_DOTS_PER_MM * calibScaleY))

    ctx.save()

    // Rotação individual de elemento se houver
    if (el.rotation) {
      const cx = xDots + wDots / 2
      const cy = yDots + hDots / 2
      ctx.translate(cx, cy)
      ctx.rotate((el.rotation * Math.PI) / 180)
      ctx.translate(-cx, -cy)
    }

    const resolved = resolveLabelContent(el.content || '', variables, false)

    if (el.type === 'image' && el.imageData) {
      try {
        const img = await loadImage(el.imageData)
        const radiusDots = Math.round(
          (el.borderRadius_mm !== undefined ? el.borderRadius_mm : 2) * ELGIN_DOTS_PER_MM,
        )

        if (radiusDots > 0) {
          ctx.beginPath()
          if (ctx.roundRect) {
            ctx.roundRect(xDots, yDots, wDots, hDots, radiusDots)
          } else {
            ctx.rect(xDots, yDots, wDots, hDots)
          }
          ctx.clip()
        }

        // Desenha a imagem na resolução nativa do elemento, nítida
        ctx.drawImage(img, xDots, yDots, wDots, hDots)
      } catch (err) {
        console.warn('Erro ao desenhar imagem no canvas da etiqueta:', err)
      }
    } else if (el.type === 'text') {
      // Calibração de tamanho de fonte no canvas 203 DPI:
      // A 203 DPI, 1 mm = 8 dots.
      // Aprovado pelo usuário: fonte 10 ≈ 3mm de altura impressa = 24 dots (à escala 1.0).
      // Se houver calibração Y, a fonte também é compensada proporcionalmente.
      const rawFontSize = Number(el.fontSize) || 10
      const fontSizePx = Math.max(10, Math.round(rawFontSize * 2.4 * calibScaleY))

      const fontStyle = el.fontStyle === 'italic' ? 'italic ' : ''
      const fontWeight = el.fontWeight === 'bold' ? 'bold ' : 'normal '
      const fontFamily = el.fontFamily || 'Arial, sans-serif'
      ctx.font = `${fontStyle}${fontWeight}${fontSizePx}px ${fontFamily}`

      ctx.fillStyle = '#000000'
      ctx.textBaseline = 'top'

      // Borda do container de texto se configurada
      if (el.borderWidth_px && el.borderWidth_px > 0) {
        ctx.strokeStyle = el.borderColor || '#000000'
        ctx.lineWidth = Math.max(1, Math.round(el.borderWidth_px * 2))
        ctx.strokeRect(xDots, yDots, wDots, hDots)
      }

      // Quebra de texto (wrap) automática para caber na largura sem cortar nem trepar
      const innerPadding = el.borderWidth_px ? 4 : 1
      const maxTextWidth = Math.max(20, wDots - innerPadding * 2)
      const lines = wrapText(ctx, resolved, maxTextWidth)
      const lineHeight = Math.round(fontSizePx * 1.18)

      let currentY = yDots + innerPadding
      for (let l = 0; l < lines.length; l++) {
        // Se ultrapassar a altura máxima do elemento, para
        if (currentY + fontSizePx > yDots + hDots + 4 && l > 0) break

        const line = lines[l]
        let drawX = xDots + innerPadding
        if (el.textAlign === 'center') {
          const m = ctx.measureText(line)
          drawX = xDots + (wDots - m.width) / 2
        } else if (el.textAlign === 'right') {
          const m = ctx.measureText(line)
          drawX = xDots + wDots - innerPadding - m.width
        }

        ctx.fillText(line, drawX, currentY)
        currentY += lineHeight
      }
    } else if (el.type === 'barcode') {
      const codeValue = resolved.trim() || '12345678'
      try {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        JsBarcode(svg, codeValue, {
          format: el.barcodeFormat || 'CODE128',
          displayValue: el.displayValue !== false,
          fontSize: Math.max(12, Math.round((el.fontSize || 9) * 2)),
          margin: 0,
          width: 2,
          height: Math.max(30, Math.round(hDots * 0.65)),
        })
        const svgData = new XMLSerializer().serializeToString(svg)
        const svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgData)
        const barcodeImg = await loadImage(svgUrl)
        ctx.drawImage(barcodeImg, xDots, yDots, wDots, hDots)
      } catch (err) {
        console.warn('Erro ao renderizar código de barras no canvas:', err)
      }
    } else if (el.type === 'qrcode') {
      const qrValue = resolved.trim() || 'https://mrtbusmar.com.br'
      try {
        const qrDataUrl = await QRCode.toDataURL(qrValue, {
          margin: 1,
          width: Math.min(wDots, hDots),
        })
        const qrImg = await loadImage(qrDataUrl)
        ctx.drawImage(qrImg, xDots, yDots, Math.min(wDots, hDots), Math.min(wDots, hDots))
      } catch (err) {
        console.warn('Erro ao desenhar QR Code no canvas:', err)
      }
    } else if (el.type === 'rectangle' || el.type === 'square' || el.type === 'oblong') {
      let radiusDots = 0
      if (el.type === 'oblong') {
        const autoRadiusMm = Math.min(Number(el.width_mm) || 0, Number(el.height_mm) || 0) / 2
        const rMm = el.borderRadius_mm !== undefined ? el.borderRadius_mm : autoRadiusMm
        radiusDots = Math.round(rMm * ELGIN_DOTS_PER_MM)
      } else {
        radiusDots = Math.round((Number(el.borderRadius_mm) || 0) * ELGIN_DOTS_PER_MM)
      }

      const bWidthMm = el.borderWidth_mm !== undefined ? el.borderWidth_mm : 0.4
      const bWidthDots = Math.max(1, Math.round(bWidthMm * ELGIN_DOTS_PER_MM))
      const bColor = el.borderColor || '#000000'
      const fill = el.fillColor || 'transparent'

      ctx.beginPath()
      if (radiusDots > 0 && ctx.roundRect) {
        ctx.roundRect(xDots, yDots, wDots, hDots, radiusDots)
      } else {
        ctx.rect(xDots, yDots, wDots, hDots)
      }

      if (fill && fill !== 'transparent') {
        ctx.fillStyle = fill
        ctx.fill()
      }
      if (bWidthMm > 0 && el.borderStyle !== 'none') {
        ctx.strokeStyle = bColor
        ctx.lineWidth = bWidthDots
        ctx.stroke()
      }

      if (resolved) {
        const fSizePx = Math.max(10, Math.round((Number(el.fontSize) || 9) * 2.2 * calibScaleY))
        ctx.font = `normal ${fSizePx}px ${el.fontFamily || 'Arial, sans-serif'}`
        ctx.fillStyle = '#000000'
        ctx.textBaseline = 'middle'
        const m = ctx.measureText(resolved)
        const drawX = xDots + (wDots - m.width) / 2
        const drawY = yDots + hDots / 2
        ctx.fillText(resolved, drawX, drawY)
      }
    }

    ctx.restore()
  }

  return canvas
}

/**
 * Converte um lote de etiquetas em dataURLs (PNGs em resolução nativa 800x400 dots = 100x50 mm)
 */
export async function rasterizeLabelBatch(
  elements: LabelElement[],
  variablesList: Record<string, string>[],
  config: LabelConfig,
  options: RasterizeOptions = {},
): Promise<string[]> {
  const resultDataUrls: string[] = []

  for (const vars of variablesList) {
    const canvas = await rasterizeLabelToCanvas(elements, vars, config, options)
    const dataUrl = canvas.toDataURL('image/png')
    resultDataUrls.push(dataUrl)
  }

  return resultDataUrls
}
