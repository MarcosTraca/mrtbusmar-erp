/**
 * Gerador de PDF puro client-side em conformidade com ISO 32000-1 (PDF 1.4 / 1.7)
 * Sem dependências externas pesadas, garantindo fidelidade com a impressão oficial
 * (logo da empresa de company_profile, azul #2070A0, CAIXA ALTA, itens, pagamentos, parcelas).
 */

import { measurePdfText } from './pdfTextWrap'

interface TextLine {
  text: string
  x: number
  y: number
  fontSize: number
  font?: 'F1' | 'F2' // F1 = Helvetica, F2 = Helvetica-Bold
  color?: [number, number, number] // [r, g, b] 0..1
  /**
   * [0.0.1325] Rotação do texto em GRAUS, no sentido ANTI-HORÁRIO no espaço do
   * PDF (y cresce para cima). Ausente/0 = texto horizontal (comportamento atual).
   * Emitida na matriz do operador Tm (cos sin -sin cos). Marca d'água diagonal
   * da OS usa 45 (equivale visualmente ao rotate(-45deg) do CSS da impressão).
   */
  rotationDeg?: number
}

/** [0.0.1325] Configuração da marca d'água (aplicada a TODAS as páginas no buildPdf). */
export interface PdfWatermarkConfig {
  text: string
  fontSize: number
  color?: [number, number, number]
  rotationDeg?: number
}

interface RectShape {
  x: number
  y: number
  width: number
  height: number
  fillColor?: [number, number, number]
  strokeColor?: [number, number, number]
  lineWidth?: number
  /** [0.0.869] Raio dos cantos em pontos — desenha a caixa com cantos arredondados (modelo NOTAS do PDF da OS). */
  radius?: number
}

interface LineShape {
  x1: number
  y1: number
  x2: number
  y2: number
  color?: [number, number, number]
  lineWidth?: number
}

interface ImageObj {
  x: number
  y: number
  width: number
  height: number
  imgWidth: number
  imgHeight: number
  rgbBytes: Uint8Array
}

export class SimplePdfDocument {
  // A4 dimensions in points (72 points per inch): 210mm x 297mm = 595.28 x 841.89 points
  public readonly pageWidth: number
  public readonly pageHeight: number

  private pages: {
    texts: TextLine[]
    rects: RectShape[]
    lines: LineShape[]
    images: ImageObj[]
  }[] = []

  private currentPageIndex = -1

  /** [0.0.1329] Marca d'água do documento (nula = nenhuma). Desenhada NA FRENTE
   * do conteúdo de cada página (último ops do stream, por cima dos desenhos),
   * com transparência real via ExtGState (/ca) para os dados continuarem
   * legíveis por baixo (pedido do usuário: "o retrabalho tem que vir na
   * frente"). */
  private watermark: PdfWatermarkConfig | null = null

  constructor(orientation: 'portrait' | 'landscape' = 'portrait') {
    // Paisagem troca as dimensões A4 (297mm x 210mm = 841.89 x 595.28 points)
    if (orientation === 'landscape') {
      this.pageWidth = 841.89
      this.pageHeight = 595.28
    } else {
      this.pageWidth = 595.28
      this.pageHeight = 841.89
    }
    this.addPage()
  }

  public addPage(): void {
    this.pages.push({
      texts: [],
      rects: [],
      lines: [],
      images: [],
    })
    this.currentPageIndex = this.pages.length - 1
  }

  public drawRect(r: RectShape): void {
    if (this.currentPageIndex >= 0) {
      this.pages[this.currentPageIndex].rects.push(r)
    }
  }

  /** [0.0.869] Caixa com cantos arredondados (curvas Bézier), mesmo traço de drawRect. */
  public drawRoundedRect(r: Omit<RectShape, 'radius'> & { radius?: number }): void {
    if (this.currentPageIndex >= 0) {
      this.pages[this.currentPageIndex].rects.push({ ...r, radius: r.radius ?? 6 })
    }
  }

  public drawLine(l: LineShape): void {
    if (this.currentPageIndex >= 0) {
      this.pages[this.currentPageIndex].lines.push(l)
    }
  }

  public drawText(t: TextLine): void {
    if (this.currentPageIndex >= 0) {
      this.pages[this.currentPageIndex].texts.push(t)
    }
  }

  public drawImage(img: ImageObj): void {
    if (this.currentPageIndex >= 0) {
      this.pages[this.currentPageIndex].images.push(img)
    }
  }

  /**
   * [0.0.1325] Define a marca d'água do documento. Deve ser chamada ANTES do
   * buildPdf() — vale para TODAS as páginas existentes e para as criadas depois.
   * Texto diagonal centralizado na página, cinza translúcido (alpha real via
   * ExtGState). [0.0.1329] desenhada NA FRENTE do conteúdo (por cima, sem
   * esconder os dados graças ao alpha 25%). Passar null remove.
   */
  public setWatermark(w: PdfWatermarkConfig | null): void {
    this.watermark = w
  }

  /**
   * Converte texto UTF-8/Latin1 para escape seguro em string PDF literal (...)
   */
  private escapePdfText(str: string): string {
    // Normaliza acentos para caracteres compatíveis com WinAnsiEncoding / PDFDocEncoding
    const map: Record<string, string> = {
      á: 'a',
      à: 'a',
      ã: 'a',
      â: 'a',
      ä: 'a',
      Á: 'A',
      À: 'A',
      Ã: 'A',
      Â: 'A',
      Ä: 'A',
      é: 'e',
      è: 'e',
      ê: 'e',
      ë: 'e',
      É: 'E',
      È: 'E',
      Ê: 'E',
      Ë: 'E',
      í: 'i',
      ì: 'i',
      î: 'i',
      ï: 'i',
      Í: 'I',
      Ì: 'I',
      Î: 'I',
      Ï: 'I',
      ó: 'o',
      ò: 'o',
      õ: 'o',
      ô: 'o',
      ö: 'o',
      Ó: 'O',
      Ò: 'O',
      Õ: 'O',
      Ô: 'O',
      Ö: 'O',
      ú: 'u',
      ù: 'u',
      û: 'u',
      ü: 'u',
      Ú: 'U',
      Ù: 'U',
      Û: 'U',
      Ü: 'U',
      ç: 'c',
      Ç: 'C',
      ñ: 'n',
      Ñ: 'N',
      º: 'o.',
      ª: 'a.',
      '·': '-',
      '–': '-',
      '—': '-',
      '•': '*',
      '“': '"',
      '”': '"',
      '‘': "'",
      '’': "'",
      '\u00A0': ' ', // Non-breaking space (NBSP) -> espaço ASCII simples (evita 'Ã ' ou 'Â ' no PDF)
      '\u202F': ' ', // Narrow no-break space
      '\u2007': ' ', // Figure space
      '\uFEFF': '', // Zero-width no-break space
    }

    // 1. Substitui espaços especiais (NBSP, narrow NBSP etc.) e caracteres mapeados
    // Especial atenção a sequências corrompidas de NBSP UTF-8 interpretado como Latin-1 (0xC2 0xA0 -> 'Â' ou 'Ã')
    let clean = String(str || '')
      // Normaliza qualquer variante de NBSP e espaços de largura fixa para espaço regular
      .replace(/[\u00A0\u202F\u2007\uFEFF]/g, ' ')
      // Remove artefatos de encoding UTF-8 quebrado antes de espaço ("R$ Â ", "R$ Ã ", etc.)
      .replace(/R\$\s*[\u00C2\u00C3\u00A0]+\s*/g, 'R$ ')
      // Substitui caracteres mapeados
      .replace(
        /[áàãâäÁÀÃÂÄéèêëÉÈÊËíìîïÍÌÎÏóòõôöÓÒÕÔÖúùûüÚÙÛÜçÇñÑºª·–—•“”‘’\u00A0\u202F\u2007\uFEFF]/g,
        (c) => (map[c] !== undefined ? map[c] : c),
      )

    // Remove qualquer caractere fora do alcance ASCII imprimível padrão (32-126) substituindo por espaço ou removendo
    clean = clean.replace(/[^\x20-\x7E]/g, (char) => {
      return map[char] !== undefined ? map[char] : ' '
    })

    return clean
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .replace(/\r/g, '')
  }

  /**
   * Compila o arquivo PDF binário completo e retorna Uint8Array
   */
  public buildPdf(): Uint8Array {
    const objects: { id: number; data: string | Uint8Array }[] = []
    let nextId = 1

    const catalogId = nextId++
    const pagesId = nextId++
    const font1Id = nextId++
    const font2Id = nextId++

    // [0.0.1325] ExtGState com transparência (ca/CA) — usado apenas pela marca
    // d'água; registrado nos recursos de TODAS as páginas (inócuo sem uso).
    const gsId = nextId++

    const pageObjIds: number[] = []
    const contentObjIds: number[] = []
    const imageObjIdsByPage: number[][] = []

    // Registra objetos para cada página
    for (let pIdx = 0; pIdx < this.pages.length; pIdx++) {
      const page = this.pages[pIdx]
      const pId = nextId++
      pageObjIds.push(pId)

      const imgIds: number[] = []
      for (let iIdx = 0; iIdx < page.images.length; iIdx++) {
        imgIds.push(nextId++)
      }
      imageObjIdsByPage.push(imgIds)

      const cId = nextId++
      contentObjIds.push(cId)
    }

    // 1. Catalog
    objects.push({
      id: catalogId,
      data: `<< /Type /Catalog /Pages ${pagesId} 0 R >>`,
    })

    // 2. Pages
    objects.push({
      id: pagesId,
      data: `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${
        this.pages.length
      } >>`,
    })

    // 3. Fonts: F1 (Helvetica), F2 (Helvetica-Bold)
    objects.push({
      id: font1Id,
      data: `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`,
    })
    objects.push({
      id: font2Id,
      data: `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`,
    })

    // [0.0.1325] Estado gráfico da marca d'água: 25% de opacidade (equivalente
    // ao gray-500/25 da impressão HTML).
    objects.push({
      id: gsId,
      data: `<< /Type /ExtGState /ca 0.25 /CA 0.25 >>`,
    })

    // 4. Cada página
    for (let pIdx = 0; pIdx < this.pages.length; pIdx++) {
      const page = this.pages[pIdx]
      const pId = pageObjIds[pIdx]
      const cId = contentObjIds[pIdx]
      const imgIds = imageObjIdsByPage[pIdx]

      let xObjectDict = ''
      if (imgIds.length > 0) {
        xObjectDict = `/XObject << ${imgIds.map((id, i) => `/Im${i + 1} ${id} 0 R`).join(' ')} >>`
      }

      objects.push({
        id: pId,
        data: `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${this.pageWidth.toFixed(
          2,
        )} ${this.pageHeight.toFixed(2)}] /Resources << /Font << /F1 ${font1Id} 0 R /F2 ${font2Id} 0 R >> /ExtGState << /GS0 ${gsId} 0 R >> ${xObjectDict} >> /Contents ${cId} 0 R >>`,
      })

      // Imagens da página
      for (let iIdx = 0; iIdx < page.images.length; iIdx++) {
        const img = page.images[iIdx]
        const imgId = imgIds[iIdx]

        const headerStr = `<< /Type /XObject /Subtype /Image /Width ${img.imgWidth} /Height ${img.imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length ${img.rgbBytes.length} >>\nstream\n`
        const footerStr = `\nendstream`

        const enc = new TextEncoder()
        const hBytes = enc.encode(headerStr)
        const fBytes = enc.encode(footerStr)
        const totalLen = hBytes.length + img.rgbBytes.length + fBytes.length
        const fullImgBytes = new Uint8Array(totalLen)
        fullImgBytes.set(hBytes, 0)
        fullImgBytes.set(img.rgbBytes, hBytes.length)
        fullImgBytes.set(fBytes, hBytes.length + img.rgbBytes.length)

        objects.push({
          id: imgId,
          data: fullImgBytes,
        })
      }

      // Conteúdo de comandos da página
      let stream = ''

      // [0.0.1329] Marca d'água da página — desenhada NO FIM do stream (ver
      // emitWatermark abaixo): fica NA FRENTE do conteúdo, pedido do usuário
      // ("o retrabalho tem que vir na frente"), com alpha real (ExtGState) para
      // não esconder os dados por baixo.
      const emitWatermark = (): string => {
        if (!this.watermark) return ''
        const wmText = this.escapePdfText(this.watermark.text)
        const wmFontSize = this.watermark.fontSize
        const wmFont = 'F2' // Helvetica-Bold — mesma pegada da marca da impressão HTML
        const wmColor = this.watermark.color || [0.42, 0.45, 0.5]
        const wmRotation = ((this.watermark.rotationDeg ?? 45) * Math.PI) / 180
        const cos = Math.cos(wmRotation)
        const sin = Math.sin(wmRotation)
        const wmWidth = measurePdfText(this.watermark.text, wmFontSize, true)
        // Centro da página; a linha de base recua metade do comprimento ao longo
        // da diagonal e desce ~metade da altura da caixa (cap height) perpendicular.
        const wmStartX = this.pageWidth / 2 - (wmWidth / 2) * cos - wmFontSize * 0.36 * -sin
        const wmStartPdfY = this.pageHeight / 2 - (wmWidth / 2) * sin - wmFontSize * 0.36 * cos
        return (
          `q\n` +
          `/GS0 gs\n` +
          `${wmColor[0].toFixed(3)} ${wmColor[1].toFixed(3)} ${wmColor[2].toFixed(3)} rg\n` +
          `/${wmFont} ${wmFontSize.toFixed(2)} Tf\n` +
          `${cos.toFixed(4)} ${sin.toFixed(4)} ${(-sin).toFixed(4)} ${cos.toFixed(4)} ${wmStartX.toFixed(2)} ${wmStartPdfY.toFixed(2)} Tm\n` +
          `(${wmText}) Tj\n` +
          `Q\n`
        )
      }

      // Retângulos
      for (const r of page.rects) {
        // Conversão de coordenadas (PDF usa y=0 na base inferior da folha)
        const pdfY = this.pageHeight - r.y - r.height
        if (r.fillColor) {
          stream += `${r.fillColor[0].toFixed(3)} ${r.fillColor[1].toFixed(
            3,
          )} ${r.fillColor[2].toFixed(3)} rg\n`
        }
        if (r.strokeColor) {
          stream += `${r.strokeColor[0].toFixed(3)} ${r.strokeColor[1].toFixed(
            3,
          )} ${r.strokeColor[2].toFixed(3)} RG\n`
        }
        if (r.lineWidth) {
          stream += `${r.lineWidth.toFixed(2)} w\n`
        }
        if (r.radius && r.radius > 0) {
          // [0.0.869] Cantos arredondados via curvas Bézier (k = constante do círculo),
          // sentido horário em coordenadas PDF (y cresce para cima).
          const rad = Math.min(r.radius, r.width / 2, r.height / 2)
          const k = rad * 0.5523
          const L = r.x
          const R = r.x + r.width
          const B = pdfY
          const T = pdfY + r.height
          stream += `${(L + rad).toFixed(2)} ${B.toFixed(2)} m\n`
          stream += `${(R - rad).toFixed(2)} ${B.toFixed(2)} l\n`
          stream += `${(R - rad + k).toFixed(2)} ${B.toFixed(2)} ${R.toFixed(2)} ${(B + rad - k).toFixed(2)} ${R.toFixed(2)} ${(B + rad).toFixed(2)} c\n`
          stream += `${R.toFixed(2)} ${(T - rad).toFixed(2)} l\n`
          stream += `${R.toFixed(2)} ${(T - rad + k).toFixed(2)} ${(R - rad + k).toFixed(2)} ${T.toFixed(2)} ${(R - rad).toFixed(2)} ${T.toFixed(2)} c\n`
          stream += `${(L + rad).toFixed(2)} ${T.toFixed(2)} l\n`
          stream += `${(L + rad - k).toFixed(2)} ${T.toFixed(2)} ${L.toFixed(2)} ${(T - rad + k).toFixed(2)} ${L.toFixed(2)} ${(T - rad).toFixed(2)} c\n`
          stream += `${L.toFixed(2)} ${(B + rad).toFixed(2)} l\n`
          stream += `${L.toFixed(2)} ${(B + rad - k).toFixed(2)} ${(L + rad - k).toFixed(2)} ${B.toFixed(2)} ${(L + rad).toFixed(2)} ${B.toFixed(2)} c\n`
          stream += `h\n`
        } else {
          stream += `${r.x.toFixed(2)} ${pdfY.toFixed(2)} ${r.width.toFixed(2)} ${r.height.toFixed(
            2,
          )} re\n`
        }
        if (r.fillColor && r.strokeColor) {
          stream += `B\n`
        } else if (r.fillColor) {
          stream += `f\n`
        } else {
          stream += `S\n`
        }
      }

      // Linhas
      for (const l of page.lines) {
        const pdfY1 = this.pageHeight - l.y1
        const pdfY2 = this.pageHeight - l.y2
        if (l.color) {
          stream += `${l.color[0].toFixed(3)} ${l.color[1].toFixed(3)} ${l.color[2].toFixed(3)} RG\n`
        }
        if (l.lineWidth) {
          stream += `${l.lineWidth.toFixed(2)} w\n`
        }
        stream += `${l.x1.toFixed(2)} ${pdfY1.toFixed(2)} m ${l.x2.toFixed(2)} ${pdfY2.toFixed(
          2,
        )} l S\n`
      }

      // Imagens posicionadas
      for (let iIdx = 0; iIdx < page.images.length; iIdx++) {
        const img = page.images[iIdx]
        const pdfY = this.pageHeight - img.y - img.height
        stream += `q\n`
        stream += `${img.width.toFixed(2)} 0 0 ${img.height.toFixed(2)} ${img.x.toFixed(
          2,
        )} ${pdfY.toFixed(2)} cm\n`
        stream += `/Im${iIdx + 1} Do\n`
        stream += `Q\n`
      }

      // Textos
      for (const t of page.texts) {
        const pdfY = this.pageHeight - t.y
        const fontName = t.font || 'F1'
        const color = t.color || [0, 0, 0]
        stream += `BT\n`
        stream += `/${fontName} ${t.fontSize.toFixed(2)} Tf\n`
        stream += `${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} rg\n`
        if (t.rotationDeg) {
          // [0.0.1325] Matriz de rotação anti-horária (cos sin -sin cos) no Tm
          const rad = (t.rotationDeg * Math.PI) / 180
          const c = Math.cos(rad)
          const s = Math.sin(rad)
          stream += `${c.toFixed(4)} ${s.toFixed(4)} ${(-s).toFixed(4)} ${c.toFixed(4)} ${t.x.toFixed(2)} ${pdfY.toFixed(2)} Tm\n`
        } else {
          stream += `1 0 0 1 ${t.x.toFixed(2)} ${pdfY.toFixed(2)} Tm\n`
        }
        stream += `(${this.escapePdfText(t.text)}) Tj\n`
        stream += `ET\n`
      }

      // [0.0.1329] Marca d'água POR ÚLTIMO no stream = NA FRENTE do conteúdo
      // (com transparência 25% — os dados continuam legíveis por baixo).
      stream += emitWatermark()

      const streamBytes = new TextEncoder().encode(stream)
      const cHeader = `<< /Length ${streamBytes.length} >>\nstream\n`
      const cFooter = `\nendstream`
      const chBytes = new TextEncoder().encode(cHeader)
      const cfBytes = new TextEncoder().encode(cFooter)

      const cFull = new Uint8Array(chBytes.length + streamBytes.length + cfBytes.length)
      cFull.set(chBytes, 0)
      cFull.set(streamBytes, chBytes.length)
      cFull.set(cfBytes, chBytes.length + streamBytes.length)

      objects.push({
        id: cId,
        data: cFull,
      })
    }

    // Monta o arquivo final com tabela XRef
    const header = new TextEncoder().encode('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')
    const chunks: Uint8Array[] = [header]
    let currentOffset = header.length

    const offsets: number[] = [0] // Objeto 0 é sempre especial
    // Ordena objetos por id
    objects.sort((a, b) => a.id - b.id)

    for (const obj of objects) {
      offsets[obj.id] = currentOffset
      const objHeader = new TextEncoder().encode(`${obj.id} 0 obj\n`)
      const objFooter = new TextEncoder().encode('\nendobj\n')

      chunks.push(objHeader)
      currentOffset += objHeader.length

      if (typeof obj.data === 'string') {
        const dBytes = new TextEncoder().encode(obj.data)
        chunks.push(dBytes)
        currentOffset += dBytes.length
      } else {
        chunks.push(obj.data)
        currentOffset += obj.data.length
      }

      chunks.push(objFooter)
      currentOffset += objFooter.length
    }

    // Tabela XRef
    const xrefOffset = currentOffset
    let xref = `xref\n0 ${objects.length + 1}\n`
    xref += `0000000000 65535 f \n`
    for (let i = 1; i <= objects.length; i++) {
      const offStr = String(offsets[i]).padStart(10, '0')
      xref += `${offStr} 00000 n \n`
    }

    xref += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`

    const xrefBytes = new TextEncoder().encode(xref)
    chunks.push(xrefBytes)

    // Junta todos os chunks
    const totalSize = chunks.reduce((acc, c) => acc + c.length, 0)
    const result = new Uint8Array(totalSize)
    let pos = 0
    for (const c of chunks) {
      result.set(c, pos)
      pos += c.length
    }

    return result
  }
}

/**
 * Carrega uma imagem de URL e extrai buffer RGB descompactado para inclusão vetorial/raster no PDF
 */
export async function loadImageAsRgbBytes(
  url: string,
  maxDim = 200,
): Promise<{ rgbBytes: Uint8Array; width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        let w = img.naturalWidth || img.width
        let h = img.naturalHeight || img.height
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h)
          w = Math.round(w * ratio)
          h = Math.round(h * ratio)
        }

        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(null)
          return
        }

        // Fundo branco caso haja transparência PNG
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)

        const imgData = ctx.getImageData(0, 0, w, h).data
        const rgbBytes = new Uint8Array(w * h * 3)
        let ptr = 0
        for (let i = 0; i < imgData.length; i += 4) {
          rgbBytes[ptr++] = imgData[i] // R
          rgbBytes[ptr++] = imgData[i + 1] // G
          rgbBytes[ptr++] = imgData[i + 2] // B
        }

        resolve({ rgbBytes, width: w, height: h })
      } catch (e) {
        console.warn('Falha ao rasterizar imagem para PDF:', e)
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}
