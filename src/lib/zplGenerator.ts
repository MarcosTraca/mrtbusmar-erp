// Gerador de código ZPL II (Zebra Programming Language) para impressoras térmicas
// Calibrado especificamente para Elgin L42 Pro / L42 Pro Full (bobina 104,1 x 50,8 mm, 203 dpi, 8 dots/mm)
import type { LabelConfig, LabelElement } from '@/services/labelTemplates'
import { resolveLabelContent } from './labelUtils'

export const ZPL_DPI = 203
export const ZPL_DOTS_PER_MM = 8 // 203 dpi / 25.4 mm ≈ 8.0 dots/mm
export const ZPL_LABEL_WIDTH_DOTS = 832 // 104 mm x 8 = 832 dots (^PW832)
export const ZPL_LABEL_HEIGHT_DOTS = 406 // 50.8 mm x 8 = 406 dots (^LL406)

/**
 * Converte valor em milímetros para pontos da impressora térmica (203 dpi = 8 dots/mm)
 */
export function mmToDots(mm: number): number {
  return Math.round((Number(mm) || 0) * ZPL_DOTS_PER_MM)
}

/**
 * Sanitiza texto para ZPL removendo ou escapando caracteres de controle conflitantes
 */
export function sanitizeZplText(text: string): string {
  if (!text) return ''
  // Substitui quebras de linha por espaços ou barra invertida conforme padrão ZPL
  return String(text)
    .replace(/\r\n|\r|\n/g, ' ')
    .replace(/\^/g, ' ')
    .replace(/~/g, ' ')
    .trim()
}

/**
 * Converte um elemento de imagem (base64/dataURL) em comando ZPL ^GF (Graphic Field)
 * através de um canvas HTML em memória.
 */
export async function convertDataUrlToZplGraphic(
  dataUrl: string,
  targetWidthDots: number,
  targetHeightDots: number,
): Promise<string> {
  if (typeof document === 'undefined' || !dataUrl || !dataUrl.startsWith('data:image')) {
    return ''
  }

  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const width = Math.max(8, targetWidthDots)
        const height = Math.max(8, targetHeightDots)

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve('')
          return
        }

        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)

        const imgData = ctx.getImageData(0, 0, width, height)
        const pixels = imgData.data

        // ZPL ^GF espera linhas alinhadas em bytes (múltiplos de 8 pixels)
        const bytesPerRow = Math.ceil(width / 8)
        const totalBytes = bytesPerRow * height
        let hexString = ''

        for (let y = 0; y < height; y++) {
          for (let b = 0; b < bytesPerRow; b++) {
            let byteVal = 0
            for (let bit = 0; bit < 8; bit++) {
              const x = b * 8 + bit
              if (x < width) {
                const idx = (y * width + x) * 4
                // Luminância: se for escuro (abaixo de 128), marca 1 (ponto térmico aceso)
                const r = pixels[idx]
                const g = pixels[idx + 1]
                const blue = pixels[idx + 2]
                const a = pixels[idx + 3]
                const isBlack = a > 120 && 0.299 * r + 0.587 * g + 0.114 * blue < 140
                if (isBlack) {
                  byteVal |= 1 << (7 - bit)
                }
              }
            }
            const byteHex = byteVal.toString(16).padStart(2, '0').toUpperCase()
            hexString += byteHex
          }
        }

        // Formato: ^GFA,totalBytes,totalBytes,bytesPerRow,hexData
        const zplGf = `^GFA,${totalBytes},${totalBytes},${bytesPerRow},${hexString}`
        resolve(zplGf)
      } catch (err) {
        console.warn('Erro ao converter imagem em ZPL ^GF:', err)
        resolve('')
      }
    }
    img.onerror = () => resolve('')
    img.src = dataUrl
  })
}

/**
 * Converte um único elemento do editor MRT Busmar em comandos ZPL
 */
export async function renderElementToZpl(
  el: LabelElement,
  variables: Record<string, string>,
  originOffsetXDots: number = 0,
  originOffsetYDots: number = 0,
): Promise<string> {
  const x = Math.max(0, mmToDots(el.x_mm) + originOffsetXDots)
  const y = Math.max(0, mmToDots(el.y_mm) + originOffsetYDots)
  const widthDots = Math.max(1, mmToDots(el.width_mm))
  const heightDots = Math.max(1, mmToDots(el.height_mm))

  const resolvedContent = resolveLabelContent(el.content || '', variables, false)

  switch (el.type) {
    case 'text': {
      if (!resolvedContent.trim()) return ''
      // Calibração de fonte ZPL (^A0N,h,w):
      // Fonte base 10 ≈ 3.2mm ≈ 26 dots de altura, largura condizente
      const fontSizeMm = (el.fontSize || 10) * 0.32
      const fontHeightDots = Math.max(
        16,
        Math.min(64, Math.round(fontSizeMm * ZPL_DOTS_PER_MM * 1.05)),
      )
      // Largura da fonte ligeiramente condensada (0.85) para caber perfeitamente na linha sem quebrar
      const fontWidthDots = Math.max(12, Math.round(fontHeightDots * 0.85))

      const alignCode = el.textAlign === 'center' ? 'C' : el.textAlign === 'right' ? 'R' : 'L'
      const sanitized = sanitizeZplText(resolvedContent)

      // Se for descrição de peça ou texto longo, usa Field Block (^FB) para não cortar e quebrar suavemente
      const isLongText =
        sanitized.length > 35 || el.content.includes('{descricao') || el.content.includes('{peca')
      if (isLongText) {
        const maxLines = Math.max(2, Math.min(4, Math.floor(heightDots / fontHeightDots) || 2))
        return [
          `^FO${x},${y}`,
          `^A0N,${fontHeightDots},${fontWidthDots}`,
          `^FB${widthDots},${maxLines},0,${alignCode},0`,
          `^FD${sanitized}^FS`,
        ].join('\n')
      }

      return [`^FO${x},${y}`, `^A0N,${fontHeightDots},${fontWidthDots}`, `^FD${sanitized}^FS`].join(
        '\n',
      )
    }

    case 'barcode': {
      const codeValue = sanitizeZplText(resolvedContent) || '12345678'
      const barHeightDots = Math.max(24, heightDots - 18)
      const printInterp = el.displayValue !== false ? 'Y' : 'N'
      // ^BCN: Code 128, orientação Normal, altura, linha de interpretação Y/N, acima N, UCC N
      return [
        `^FO${x},${y}`,
        `^BY2,2.5,${barHeightDots}`,
        `^BCN,${barHeightDots},${printInterp},N,N`,
        `^FD>;>8${codeValue}^FS`,
      ].join('\n')
    }

    case 'qrcode': {
      const qrValue = sanitizeZplText(resolvedContent) || 'https://mrtbusmar.com.br'
      // Magnificação do QR Code de 1 a 10 (3 ou 4 é ótimo para 203 dpi)
      const mag = Math.max(2, Math.min(6, Math.round(widthDots / 45)))
      return [`^FO${x},${y}`, `^BQN,2,${mag}`, `^FDQA,${qrValue}^FS`].join('\n')
    }

    case 'rectangle':
    case 'square':
    case 'oblong': {
      const borderDots = Math.max(1, mmToDots(el.borderWidth_mm || 0.4))
      const rounding =
        el.type === 'oblong'
          ? 4
          : el.borderRadius_mm
            ? Math.min(8, Math.round(el.borderRadius_mm * 1.5))
            : 0
      // ^GBw,h,t,c,r
      const lines: string[] = [
        `^FO${x},${y}`,
        `^GB${widthDots},${heightDots},${borderDots},B,${rounding}^FS`,
      ]
      // Se houver texto dentro da forma
      if (resolvedContent.trim()) {
        const textH = Math.max(16, Math.round(18))
        const textW = Math.max(12, Math.round(16))
        lines.push(
          `^FO${x + 4},${y + Math.max(2, Math.round((heightDots - textH) / 2))}`,
          `^A0N,${textH},${textW}`,
          `^FB${widthDots - 8},1,0,C,0`,
          `^FD${sanitizeZplText(resolvedContent)}^FS`,
        )
      }
      return lines.join('\n')
    }

    case 'image': {
      if (el.imageData) {
        const graphicCmd = await convertDataUrlToZplGraphic(el.imageData, widthDots, heightDots)
        if (graphicCmd) {
          return [`^FO${x},${y}`, graphicCmd, `^FS`].join('\n')
        }
      }
      // Se for imagem sem dados ou falhar a conversão, gera um retângulo elegante reservando a área
      return [`^FO${x},${y}`, `^GB${widthDots},${heightDots},1,B,1^FS`].join('\n')
    }

    default:
      return ''
  }
}

/**
 * Gera o bloco ZPL completo para uma única etiqueta (^XA ... ^XZ)
 */
export async function generateSingleLabelZpl(
  elements: LabelElement[],
  variables: Record<string, string>,
  config?: Partial<LabelConfig>,
): Promise<string> {
  const isPortrait = config?.orientation === 'portrait'
  const printWidthDots = isPortrait ? ZPL_LABEL_HEIGHT_DOTS : ZPL_LABEL_WIDTH_DOTS
  const labelLengthDots = isPortrait ? ZPL_LABEL_WIDTH_DOTS : ZPL_LABEL_HEIGHT_DOTS

  // Offset para centralizar área útil (98 x 49mm) no papel físico (104.1 x 50.8mm)
  // Em paisagem: (104.1 - 98)/2 ≈ 3.0mm = 24 dots; (50.8 - 49)/2 ≈ 0.9mm = 7 dots
  const offsetXDots = mmToDots(Math.max(0, config?.marginLeft_mm || 3.0))
  const offsetYDots = mmToDots(Math.max(0, config?.marginTop_mm || 0.9))

  const renderedElementsPromises = elements.map((el) =>
    renderElementToZpl(el, variables, offsetXDots, offsetYDots),
  )
  const renderedElements = await Promise.all(renderedElementsPromises)
  const contentZpl = renderedElements.filter(Boolean).join('\n')

  return [
    `^XA`,
    `^PW${printWidthDots}`,
    `^LL${labelLengthDots}`,
    `^LH0,0`,
    `^PR4`, // Velocidade recomendada 4 ips para Elgin L42 Pro
    `^JMA`, // Unidades em dots
    `^CI28`, // UTF-8 Encoding no ZPL para acentos em português (ç, ã, é, etc.)
    contentZpl,
    `^XZ`,
  ].join('\n')
}

/**
 * Gera o arquivo ZPL completo para um lote de etiquetas (itens da OS ou cópias)
 */
export async function generateBatchZpl(
  elements: LabelElement[],
  variablesList: Record<string, string>[],
  config?: Partial<LabelConfig>,
): Promise<string> {
  const list = variablesList && variablesList.length > 0 ? variablesList : [{}]
  const zplLabels: string[] = []

  for (let i = 0; i < list.length; i++) {
    const vars = list[i]
    const singleZpl = await generateSingleLabelZpl(elements, vars, config)
    zplLabels.push(singleZpl)
  }

  return zplLabels.join('\n\n')
}

/**
 * Dispara o download de um arquivo .zpl no navegador
 */
export function downloadZplFile(
  zplContent: string,
  fileName: string = 'etiquetas_elgin.zpl',
): void {
  const blob = new Blob([zplContent], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName.endsWith('.zpl') ? fileName : `${fileName}.zpl`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Copia o conteúdo ZPL para a área de transferência com feedback
 */
export async function copyZplToClipboard(zplContent: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(zplContent)
    return true
  } catch (err) {
    console.warn('Erro ao copiar ZPL para a área de transferência:', err)
    return false
  }
}
