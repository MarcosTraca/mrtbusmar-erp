import { resolveLabelContent, normalizeLabelVariables } from './labelUtils'
import type { LabelCalibrationData } from '@/services/labelCalibration'
import { rotateCanvas90 } from './labelRotation'

/**
 * Rasterizador de etiquetas para canvas — v0.0.697
 * - Base 800 x 400 dots (100 x 50 mm) — a GEOMETRIA de desenho (posições em
 *   dots/mm) não muda; o canvas final é SUPERAMOSTRADO em volta dela.
 * - v0.0.697: supersampling ~3.7× (≈300 DPI na saída, 2960×1480 px em
 *   100×50 mm) — a Elgin reescalava a imagem de baixa densidade e a logo/texto
 *   saíam pixelados. Rasterizar BEM ACIMA da densidade nativa (203 DPI)
 *   mantém texto e logo nítidos no papel.
 * - v0.0.691: o texto do CABEÇALHO (logo + empresa) nunca é cortado nem muito
 *   reduzido pelo auto-fit (queixa "corta o cabeçalho / letras diminuíram").
 * - v0.0.692: o PISO DE FONTE DO CABEÇALHO vale nos DOIS caminhos (impressão e
 *   pré-visualização/miniatura): no preview da tela o cabeçalho não descia
 *   abaixo de 7pt, porque o piso geral de 5.5pt só chegava ao modo impressão.
 * - 0.0.1422: a CALIBRAÇÃO da impressora deixou de ser ctx.filter (translate +
 *   scale sobre o conteúdo JÁ desenhado) e passou a ser GEOMETRIA: x/y/w/h e
 *   fonte são transformados ANTES do clamp e do auto-fit. Com ctx.filter, o
 *   measureText media o texto sem o stretch e o render saía ampliado (~1,4×
 *   com a escala salva pela régua) — texto vazava da caixa e se sobrepunha,
 *   mesmo com o clamp de 0.0.1420. Agora medir = renderizar, e o clamp mantém
 *   tudo dentro da etiqueta (a escala nunca amplia o conteúdo para fora).
 * - 0.0.1427: MARGEM DE SEGURANÇA da área imprimível (option safeMarginMm) —
 *   encolhe TODO o desenho (fonte acompanha) para dentro da etiqueta, com
 *   margem em mm nas 4 bordas, para a área imprimível da térmica (Elgin L42
 *   Pro Full) que é MENOR que a etiqueta física. Somente no caminho de
 *   impressão (LabelPrintSheet); a miniatura/preview continua sem margem.
 * - Aguarda document.fonts.ready antes de desenhar (evita folha em branco).
 * - Auto-ajusta o tamanho da fonte para o texto caber COMPLETO na caixa
 *   (reduz gradualmente, sem truncar).
 */
export const LABEL_DOTS_PER_MM = 8 // 203 DPI ≈ 8 dots/mm (base de desenho)

/**
 * Fator de superamostragem sobre a base de 8 dots/mm — v0.0.697.
 * 3.7× ⇒ canvas de 2960×1480 px para 100×50 mm (≈29,6 px/mm de imagem).
 * Impressa a 100% no papel, a imagem tem densidade MUITO acima do cabeçote de
 * 203 DPI da Elgin: o driver reescala para baixo com suavização, e é essa
 * sobre-amostragem que elimina os pixels visíveis na logo e no texto.
 */
export const LABEL_SUPERSAMPLE = 3.7

// Cache global das fontes já carregadas nesta sessão (evita esperar de novo)
let fontsReadyPromise: Promise<void> | null = null

/**
 * Garante que TODAS as fontes usadas nas etiquetas estão prontas antes de desenhar.
 * Em ambientes sem document.fonts (testes, navegadores antigos), resolve imediatamente.
 */
export function ensureLabelFontsReady(): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve()
  if (!fontsReadyPromise) {
    try {
      const anyDoc = document as any
      if (anyDoc.fonts && typeof anyDoc.fonts.ready?.then === 'function') {
        // Espera as fontes do sistema/documento; se demorar demais, segue com fallback
        fontsReadyPromise = Promise.race([
          anyDoc.fonts.ready.then(() => undefined),
          new Promise<void>((resolve) => setTimeout(resolve, 1500)),
        ])
      } else {
        fontsReadyPromise = Promise.resolve()
      }
    } catch {
      fontsReadyPromise = Promise.resolve()
    }
  }
  return fontsReadyPromise
}

/**
 * PISO DE FONTE DO CABEÇALHO (logo + razão social) — v0.0.691/0.0.692.
 * Queixa original: "corta o cabeçalho / letras diminuíram". O auto-fit não
 * pode reduzir o texto do cabeçalho abaixo deste mínimo — ele estoura para
 * FORA da caixa em vez de encolher (nunca cortado ou ilegível). Válido para a
 * impressão térmica E para a pré-visualização/miniatura (mesma regra).
 */
const HEADER_MIN_FONT_PT = 7

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null)
      return
    }
    const img = new Image()
    // crossOrigin em dataURL é inócuo, mas em alguns navegadores/versões
    // (bug conhecido do Chromium) o onload de <img crossOrigin> com dataURL
    // simplesmente NUNCA dispara — travando Promise.all no pré-carregamento.
    img.crossOrigin = 'anonymous'
    // Rede de segurança: se o load nunca disparar (dataURL/crossOrigin),
    // resolve com timeout em vez de travar a rasterização para sempre.
    const timer = setTimeout(() => resolve(null), 4000)
    img.onload = () => {
      clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      clearTimeout(timer)
      resolve(null)
    }
    img.src = src
  })
}

// ---------------------------------------------------------------------------
// Tipagem local (espelha LabelElement de labelTemplates)
// ---------------------------------------------------------------------------
export interface RasterizerLabelElement {
  id?: string
  type: 'text' | 'barcode' | 'qrcode' | 'image' | 'rectangle' | 'ellipse' | 'line' | string
  x_mm: number
  y_mm: number
  width_mm: number
  height_mm: number
  content?: string
  fontSize?: number
  fontFamily?: string
  fontWeight?: string | number
  fontStyle?: string
  textAlign?: string
  verticalAlign?: string
  color?: string
  fillColor?: string
  borderColor?: string
  borderWidth_mm?: number
  borderStyle?: string
  borderRadius_mm?: number
  autoFit?: boolean
  zIndex?: number
  [key: string]: any
}

export interface RasterizerConfig {
  width_mm: number
  height_mm: number
  copies?: number
  marginLeft_mm?: number
  marginTop_mm?: number
  [key: string]: any
}

function mmToDots(mm: number): number {
  return Math.round(mm * LABEL_DOTS_PER_MM)
}

/**
 * 0.0.1422 — Calibração como GEOMETRIA (não ctx.filter).
 * Fator da régua aplicado às coordenadas em mm de cada elemento ANTES do
 * desenho: x' = x*sx + offset, w' = w*sx (idem Y) e fontSize' = fonte*sy —
 * mesma proporção que o stretch do filter produzia, mas agora o auto-fit
 * MEDE o texto já no espaço transformado (medir = renderizar) e o clamp
 * garante que nada saia da área útil.
 */
interface CalibrationGeometry {
  sx: number
  sy: number
  ox: number
  oy: number
}

function getCalibrationGeometry(
  cal?: LabelCalibrationData,
  skip?: boolean,
): CalibrationGeometry | null {
  if (!cal || !cal.is_active || skip) return null
  // 0.0.1423 — A calibração NUNCA AMPLIA além da etiqueta: a régua antiga foi
  // ajustada para compensar um bug do rasterizador já corrigido e salvava
  // escala ~1,43x (conteúdo de 23mm saindo como 33mm — relato do transbordo
  // persistente na Elgin L42 Pro Full). Qualquer fator > 1 amplifica o desenho
  // e é errado por construção: a escala é limitada a reduzir (máx. 1,0) e os
  // deslocamentos a ±10mm. O usuário recalibra; se medir ampliação real, o
  // ajuste correto é no tamanho do modelo/tamanho da etiqueta, não na escala.
  const clampRange = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
  const sx = clampRange(Number(cal.scale_x) || 1, 0.5, 1)
  const sy = clampRange(Number(cal.scale_y) || 1, 0.5, 1)
  const ox = clampRange(Number(cal.offset_x_mm) || 0, -10, 10)
  const oy = clampRange(Number(cal.offset_y_mm) || 0, -10, 10)
  if (sx === 1 && sy === 1 && !ox && !oy) return null
  return { sx, sy, ox, oy }
}

/**
 * 0.0.1427 — MARGEM DE SEGURANÇA DA ÁREA IMPRIMÍVEL (Elgin L42 Pro Full):
 * a área imprimível da térmica é MENOR que a etiqueta física (linhas cortavam
 * ~2–3 mm na borda direita). Encolhe TODO o desenho e empurra a origem para
 * dentro: a caixa (0,0)-(W,H) da etiqueta passa a ocupar exatamente a área
 * útil com as margens por borda. A fonte acompanha (mesma proporção), então
 * nada corta — em nenhuma borda. Independente da calibração (aplicada antes,
 * e o padrão dela é neutro). Coordenadas em mm, mesma linguagem da calibração.
 *
 * 0.0.1429 — MARGEM ASSIMÉTRICA: as 4 bordas do desenho têm margens
 * independentes; o chamador (LabelPrintSheet) passa folga extra na borda que
 * vira o TOPO da folha em pé.
 *
 * 0.0.1432 — com o giro HORÁRIO (rotateCanvas90), a borda ESQUERDA do desenho
 * (x = 0, onde as linhas COMEÇAM — "MRT BUSMAR IND...", início do texto) vira
 * o TOPO do papel — exatamente onde o papel cortava ("MRT BUSMAR IN", "DATA:
 * 23/12/20:"). O chamador (LabelPrintSheet) passa 6 mm na borda ESQUERDA do
 * desenho e 3 mm nas demais.
 */
export const LABEL_THERMAL_SAFE_MARGIN_MM = 3
/** 0.0.1432 — folga EXTRA na borda ESQUERDA do desenho (vira o topo do papel
 *  com o giro horário — onde o papel cortava: "MRT BUSMAR IN"). */
export const LABEL_THERMAL_SAFE_MARGIN_LEFT_MM = 6
export const LABEL_THERMAL_SAFE_MARGIN_RIGHT_MM = 3

function applySafeMarginGeometry(
  el: RasterizerLabelElement,
  s: { x: number; y: number },
  m: { left: number; right: number; top: number; bottom: number },
): RasterizerLabelElement {
  const out: RasterizerLabelElement = {
    ...el,
    x_mm: (Number(el.x_mm) || 0) * s.x + m.left,
    y_mm: (Number(el.y_mm) || 0) * s.y + m.top,
    width_mm: (Number(el.width_mm) || 0) * s.x,
    height_mm: (Number(el.height_mm) || 0) * s.y,
  }
  if (el.type === 'text' || el.type === 'barcode') {
    if (el.fontSize !== undefined) out.fontSize = (Number(el.fontSize) || 0) * s.y
  }
  return out
}

function applyCalibrationGeometry(
  el: RasterizerLabelElement,
  g: CalibrationGeometry,
): RasterizerLabelElement {
  const out: RasterizerLabelElement = {
    ...el,
    x_mm: (Number(el.x_mm) || 0) * g.sx + g.ox,
    y_mm: (Number(el.y_mm) || 0) * g.sy + g.oy,
    width_mm: (Number(el.width_mm) || 0) * g.sx,
    height_mm: (Number(el.height_mm) || 0) * g.sy,
  }
  if (el.type === 'text' || el.type === 'barcode') {
    if (el.fontSize !== undefined) out.fontSize = (Number(el.fontSize) || 0) * g.sy
  }
  return out
}

/**
 * 0.0.1420 — CLAMP DE CAIXA À ÁREA ÚTIL DA ETIQUETA (em dots, espaço de usuário
 * do canvas já com ctx.scale aplicado). Devolve a caixa recortada aos limites
 * físicos da etiqueta ou null quando o elemento fica 100% fora (nada a desenhar).
 * Usado por texto, retângulos/elipses/linhas e imagens — nenhum elemento sai
 * mais da área útil nem desenha meio-fora com coordenadas negativas.
 */
function clampBoxToCanvas(
  ctx: CanvasRenderingContext2D,
  xD: number,
  yD: number,
  wD: number,
  hD: number,
): { x: number; y: number; w: number; h: number } | null {
  const tr = ctx.getTransform()
  const drawScale = tr.a || 1
  const canvasWd = ctx.canvas.width / drawScale
  const canvasHd = ctx.canvas.height / drawScale
  const x2 = Math.min(xD + wD, canvasWd)
  const y2 = Math.min(yD + hD, canvasHd)
  const cx = Math.max(xD, 0)
  const cy = Math.max(yD, 0)
  const w = Math.max(0, x2 - cx)
  const h = Math.max(0, y2 - cy)
  if (w <= 0 || h <= 0) return null
  return { x: cx, y: cy, w, h }
}

/**
 * Resolve a FONTE de um elemento de imagem (v0.0.685):
 * 1. imageData (data URL do upload) — a fonte real do editor;
 * 2. content resolvido pelas variáveis, SÓ se parecer uma URL/dataURL
 *    (ex.: {logo_empresa} resolvido, http..., blob...);
 * 3. caso contrário, string vazia (o chamador aplica o fallback da logo da
 *    empresa). Nomes como "Logo" nunca mais são tratados como imagem.
 */
function resolveImageElementSrc(
  el: RasterizerLabelElement,
  vars: Record<string, string>,
  isPreview?: boolean,
): string {
  const direct = String((el as any).imageData || '').trim()
  if (direct) return direct
  const resolved = resolveLabelContent(String(el.content || ''), vars, !!isPreview).trim()
  if (!resolved) return ''
  if (/^(data:|https?:|blob:|\/)/i.test(resolved)) return resolved
  return ''
}

function resolveColor(color?: string, fallback = '#000000'): string {
  if (!color || color === 'transparent') return fallback
  return color
}

function parseWeight(weight?: string | number): string {
  if (weight === undefined || weight === null || weight === '') return 'normal'
  if (typeof weight === 'number') return String(weight)
  const w = String(weight).toLowerCase()
  if (w === 'bold' || w === '700' || w === 'bolder') return 'bold'
  if (w === '600' || w === 'semibold') return '600'
  return w
}

// ---------------------------------------------------------------------------
// Texto: desenha uma linha com auto-fit (reduz fonte até caber inteira)
// ---------------------------------------------------------------------------
function drawTextLineWithAutoFit(
  ctx: CanvasRenderingContext2D,
  text: string,
  xPx: number,
  yPx: number,
  maxWpx: number,
  maxHpx: number,
  baseFontSizePx: number,
  fontFamily: string,
  weight: string,
  fontStyle: string,
  autoFit: boolean,
): void {
  let size = baseFontSizePx
  const minSize = 4

  const fits = (s: number) => {
    ctx.font = `${fontStyle} ${weight} ${s}px ${fontFamily}`
    return ctx.measureText(text).width <= maxWpx
  }

  if (autoFit) {
    while (size > minSize && !fits(size)) {
      size -= 0.5
    }
  } else {
    ctx.font = `${fontStyle} ${weight} ${size}px ${fontFamily}`
    if (ctx.measureText(text).width > maxWpx) {
      // mesmo sem autoFit explícito, nunca deixar o texto vazar da caixa:
      let s = size
      while (s > minSize && ctx.measureText(text).width > maxWpx) {
        s -= 0.5
        ctx.font = `${fontStyle} ${weight} ${s}px ${fontFamily}`
      }
      size = s
    }
  }

  ctx.font = `${fontStyle} ${weight} ${size}px ${fontFamily}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#000000'
  ctx.fillText(text, xPx, yPx)
  void maxHpx
}

// ---------------------------------------------------------------------------
// Envolve o texto em linhas (largura limitada) e auto-ajusta a fonte para
// caber na altura disponível — usado no rasterizador e reutilizado na miniatura.
// ---------------------------------------------------------------------------
export function wrapTextToLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWpx: number,
  maxHpx: number,
  baseFontSizePx: number,
  fontFamily: string,
  weight: string,
  fontStyle: string,
  maxLines: number,
  /** 0.0.692: piso da fonte (px) — o cabeçalho não desce abaixo dele */
  minSizePx: number = 4.5,
): { lines: string[]; fontSizePx: number } {
  let size = baseFontSizePx
  const minSize = minSizePx

  const wrapAt = (s: number): string[] => {
    ctx.font = `${fontStyle} ${weight} ${s}px ${fontFamily}`
    const words = text.split(/\s+/)
    const lines: string[] = []
    let current = ''
    for (const w of words) {
      const test = current ? `${current} ${w}` : w
      if (ctx.measureText(test).width <= maxWpx || !current) {
        current = test
      } else {
        lines.push(current)
        current = w
      }
    }
    if (current) lines.push(current)
    return lines
  }

  while (size > minSize) {
    const lines = wrapAt(size)
    const lineH = size * 1.18
    const fitsHeight = lines.length <= maxLines && lines.length * lineH <= maxHpx
    const fitsWidth = lines.every((l) => ctx.measureText(l).width <= maxWpx)
    if (fitsHeight && fitsWidth) break
    size -= 0.5
  }

  const lines = wrapAt(size)
  return { lines, fontSizePx: size }
}

// ---------------------------------------------------------------------------
// Desenha um elemento de TEXTO completo (multi-linha) no canvas
// ---------------------------------------------------------------------------
function drawTextElement(
  ctx: CanvasRenderingContext2D,
  el: RasterizerLabelElement,
  vars: Record<string, string>,
  isPreview: boolean,
  /** 0.0.1420: altura efetiva até o próximo elemento (anti-sobreposição) */
  collisionLimitMm?: number,
): void {
  const raw = resolveLabelContent(String(el.content || ''), vars, isPreview)
  if (!raw) return

  const text = raw.trim()
  if (!text) return

  // 0.0.1420 — CLAMP À ÁREA ÚTIL DA ETIQUETA: elementos de modelos salvos podem
  // ter x/y/largura/altura que passam dos limites físicos da etiqueta (modelo
  // desenhado em outro tamanho, edições manuais, valores colados na borda).
  // Antes, o texto era desenhado na posição absoluta e transbordava/colidia
  // (relato: linhas da OS saindo fora da etiqueta e sobrepostas). Agora:
  // 1. a caixa do elemento é recalculada para terminar DENTRO do canvas —
  //    se o elemento começa fora da área útil, não é desenhado;
  // 2. a fonte acompanha a compressão da caixa (mesma proporção), então o
  //    texto nunca é maior do que o espaço que restou para ele;
  // 3. o bloco de linhas ainda é re-medido contra a altura disponível até o
  //    fim da etiqueta — se mesmo assim não couber, a fonte desce até caber.
  const rawX = mmToDots(Number(el.x_mm) || 0)
  const rawY = mmToDots(Number(el.y_mm) || 0)
  const rawW = mmToDots(Number(el.width_mm) || 20)
  // 0.0.1420: altura efetiva = mín(altura da caixa, limite até o próximo
  // elemento que se sobrepõe abaixo) — o texto nunca invade a linha seguinte.
  const rawH = mmToDots(
    Math.max(2, Math.min(Number(el.height_mm) || 6, collisionLimitMm ?? Infinity)),
  )

  const tr = ctx.getTransform()
  const drawScale = tr.a || 1
  const canvasWd = ctx.canvas.width / drawScale
  const canvasHd = ctx.canvas.height / drawScale

  if (rawX >= canvasWd || rawY >= canvasHd) return

  const fitW = rawW > 0 ? (canvasWd - rawX) / rawW : 1
  const fitH = rawH > 0 ? (canvasHd - rawY) / rawH : 1
  const fit = Math.min(1, fitW, fitH)

  // 0.0.1420: elemento que COMEÇA à esquerda/acima da área útil (x/y negativo)
  // entra no canvas — a caixa perde exatamente a parte que estava fora e a
  // fonte acompanha pelo auto-fit de wrapTextToLines (caixa real = wD/hD).
  const xOff = Math.max(0, -rawX)
  const yOff = Math.max(0, -rawY)

  const xD = rawX + xOff
  const yD = rawY + yOff
  const wD = Math.max(4, rawW * fit - xOff)
  const hD = Math.max(2, rawH * fit - yOff)

  const fontFamily = el.fontFamily || 'Arial'
  const weight = parseWeight(el.fontWeight)
  const fontStyle = el.fontStyle === 'italic' ? 'italic' : 'normal'
  // 0.0.692: PISO DE FONTE DO CABEÇALHO em TODOS os caminhos (impressão e
  // pré-visualização/miniatura — mesma regra, sem depender de isPreview).
  const isHeader = String(el.id || '').includes('head')
  // 0.0.703 — ESCALA ÚNICA DE FONTE: o canvas trabalha em dots (mm × LABEL_DOTS_PER_MM),
  // então 1 pt = 0.3528 mm = (LABEL_DOTS_PER_MM * 25.4 / 72) dots ≈ 2.82 dots/pt.
  // O fator antigo (1.333 = px CSS @96dpi, sem conversão p/ dots) desenhava ~54% do
  // tamanho configurado — era o cabeçalho "menor" no impresso. Mesma unidade da
  // pré-visualização (1pt = 1.333px @96dpi = 0.3528mm): editor = prévia = impresso.
  const ptToDots = (LABEL_DOTS_PER_MM * 25.4) / 72
  const headerFontFloorPx = HEADER_MIN_FONT_PT * ptToDots
  const baseFontPxRaw = (Number(el.fontSize) || 10) * ptToDots
  const baseFontPx = isHeader ? Math.max(baseFontPxRaw, headerFontFloorPx) : baseFontPxRaw

  // Cor: cabeçalho sempre preto; demais seguem a cor do elemento
  const color = isHeader ? '#000000' : resolveColor(el.color, '#000000')
  const align = el.textAlign || 'left'

  // 0.0.1420 — ALTURA EFETIVA: o wrap respeita a altura da caixa já limitada
  // pelo clamp da etiqueta E pelo limite de colisão (hD) — o bloco de linhas
  // nunca cresce para baixo a ponto invadir o elemento seguinte ou vazar.
  const belowPx = hD

  const maxW = wD * 0.94
  const maxLines = Math.max(1, Math.floor(hD / (baseFontPx * 1.18)) || 1)
  const { lines, fontSizePx } = wrapTextToLines(
    ctx,
    text,
    maxW,
    belowPx * 0.96,
    baseFontPx,
    fontFamily,
    weight,
    fontStyle,
    // 0.0.692: o cabeçalho pode ocupar ATÉ 2 linhas no topo — a caixa só tem
    // uma linha de altura e empurrar para fora colidiria com o divisor; quebrar
    // legível dentro do topo é melhor que encolher até sumir ou vazar para baixo.
    maxLines + (isHeader && maxLines === 1 ? 1 : 0),
    // piso da fonte: cabeçalho 7pt; demais 5.5pt (em px)
    // 0.0.703: pisos em dots (mesma unidade da fonte desenhada) — 7pt e 5.5pt
    isHeader ? HEADER_MIN_FONT_PT * ptToDots : 5.5 * ptToDots,
  )

  ctx.font = `${fontStyle} ${weight} ${fontSizePx}px ${fontFamily}`
  ctx.textAlign = align as CanvasTextAlign
  ctx.textBaseline = 'middle'

  const lineH = fontSizePx * 1.18
  const totalH = lines.length * lineH
  // 0.0.692: com o piso do cabeçalho e até 2 linhas, o bloco pode passar um
  // pouco da caixa — desenha centrado a partir do topo (nunca cortado no
  // limite superior do canvas; um leve avanço para baixo é aceitável).
  const blockTop = isHeader && totalH > hD ? yD : yD + Math.max(0, (hD - totalH) / 2)

  ctx.fillStyle = color
  lines.forEach((line, i) => {
    const cy = blockTop + lineH * (i + 0.5)
    let tx = xD
    if (align === 'center') tx = xD + wD / 2
    else if (align === 'right') tx = xD + wD - 2
    ctx.fillText(line, tx, cy)
  })
}

// ---------------------------------------------------------------------------
// Elementos gráficos
// ---------------------------------------------------------------------------
function drawRectOrEllipse(ctx: CanvasRenderingContext2D, el: RasterizerLabelElement): void {
  // 0.0.1420: divisórias/molduras também respeitam a área útil da etiqueta
  const box = clampBoxToCanvas(
    ctx,
    mmToDots(Number(el.x_mm) || 0),
    mmToDots(Number(el.y_mm) || 0),
    mmToDots(Number(el.width_mm) || 0),
    mmToDots(Number(el.height_mm) || 0),
  )
  if (!box) return
  const { x, y, w, h } = box
  const fill = el.fillColor && el.fillColor !== 'transparent' ? el.fillColor : null
  const borderW = Number(el.borderWidth_mm ?? el.borderWidth ?? 0) * LABEL_DOTS_PER_MM
  const stroke = el.borderColor && el.borderColor !== 'transparent' ? el.borderColor : '#000000'

  if (el.type === 'ellipse') {
    ctx.beginPath()
    if (fill) {
      ctx.fillStyle = fill
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    if (borderW > 0) {
      ctx.lineWidth = borderW
      ctx.strokeStyle = stroke
      ctx.beginPath()
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    return
  }

  if (fill) {
    ctx.fillStyle = fill
    ctx.fillRect(x, y, w, h)
  }
  if (borderW > 0) {
    ctx.lineWidth = borderW
    ctx.strokeStyle = stroke
    ctx.setLineDash(el.borderStyle === 'dashed' ? [4, 3] : [])
    ctx.strokeRect(
      x + borderW / 2,
      y + borderW / 2,
      Math.max(0, w - borderW),
      Math.max(0, h - borderW),
    )
    ctx.setLineDash([])
  }
}

function drawBarcodeOnCanvas(
  ctx: CanvasRenderingContext2D,
  el: RasterizerLabelElement,
  vars: Record<string, string>,
  isPreview: boolean,
): void {
  const content = resolveLabelContent(String(el.content || ''), vars, isPreview)
  if (!content) return
  const JsBarcode = (window as any).JsBarcode
  if (!JsBarcode) return
  try {
    // v0.0.697: gera o barcode JÁ na densidade final do canvas (largura de
    // barra = 2 px × supersampling) — desenhar 1:1 e deixar o ctx.scale
    // interpolar serrilhava as bordas das barras na térmica.
    const px = (n: number) => Math.round(n * LABEL_SUPERSAMPLE)
    const tmp = document.createElement('canvas')
    JsBarcode(tmp, content, {
      format: el.barcodeFormat || 'CODE128',
      width: 2,
      height: px(mmToDots(Number(el.height_mm) || 12)),
      displayValue: true,
      fontSize: (Number(el.fontSize) || 9) * 1.333 * LABEL_SUPERSAMPLE,
      font: el.fontFamily || 'Arial',
      margin: 0,
      flat: true,
    })
    ctx.drawImage(
      tmp,
      mmToDots(Number(el.x_mm) || 0),
      mmToDots(Number(el.y_mm) || 0),
      px(mmToDots(Number(el.width_mm) || Math.ceil(tmp.width / LABEL_SUPERSAMPLE))),
      px(mmToDots(Number(el.height_mm) || 12)),
    )
  } catch {
    /* ignore barcode errors */
  }
}

function drawQrCodeOnCanvas(
  ctx: CanvasRenderingContext2D,
  el: RasterizerLabelElement,
  vars: Record<string, string>,
  isPreview: boolean,
): void {
  const content = resolveLabelContent(String(el.content || ''), vars, isPreview)
  if (!content) return
  const QR = (window as any).QRCode || (window as any).qrcode
  if (!QR) return
  try {
    // v0.0.697: gera o QR JÁ na densidade final do canvas — QR só tem pixels
    // pretos/brancos; gerar pequeno e interpolar borrava os módulos na térmica.
    const size = Math.round(mmToDots(Number(el.width_mm) || 12) * LABEL_SUPERSAMPLE)
    const tmp = document.createElement('canvas')
    tmp.width = size
    tmp.height = size
    if (typeof QR.toCanvas === 'function') {
      QR.toCanvas(tmp, content, { width: size, margin: 0 }, () => {
        ctx.drawImage(tmp, mmToDots(Number(el.x_mm) || 0), mmToDots(Number(el.y_mm) || 0))
      })
    } else if (typeof QR === 'function') {
      QR(tmp, { text: content, width: size, margin: 0 })
      ctx.drawImage(tmp, mmToDots(Number(el.x_mm) || 0), mmToDots(Number(el.y_mm) || 0))
    }
  } catch {
    /* ignore qrcode errors */
  }
}

// ---------------------------------------------------------------------------
// Rasterização principal de UMA etiqueta
// ---------------------------------------------------------------------------
export async function rasterizeLabelToCanvas(
  elements: RasterizerLabelElement[],
  vars: Record<string, string>,
  config: RasterizerConfig,
  options?: {
    isPreview?: boolean
    calibration?: LabelCalibrationData
    skipCalibration?: boolean
    signal?: { cancelled?: boolean }
    /** URL da logo do cadastro da empresa (company_profile) — fallback para imagem sem fonte */
    companyLogoUrl?: string
    /** Uso interno do lote: logo pré-carregada uma única vez para todo o lote */
    _companyLogoImg?: HTMLImageElement | null
    /**
     * 0.0.1426/0.0.1428 — Rotaciona o conteúdo 90° na própria imagem (Elgin
     * L42 Pro Full). A etiqueta continua sendo desenhada em paisagem 100×50
     * (800×400 dots de base); o canvas DEVOLVIDO sai em retrato (1480×2960 px
     * = 50×100 mm no papel, já com o supersampling).
     *
     * 0.0.1428 — DE VOLTA (o LabelPrintSheet passa true): a mídia real da L42
     * é "2 x 4" EM PÉ (50×100 mm) e a folha sai retrato com a imagem já
     * girada — o driver não tem nada para girar. A pré-visualização da tela
     * NUNCA passa por aqui.
     *
     * 0.0.1432 — sentido do giro HORÁRIO (anti-horário saía de cabeça para
     * baixo no papel): rotateCanvas90 inverteu o sentido — nada muda aqui.
     */
    rotate90?: boolean
    /**
     * 0.0.1427 — MARGEM DE SEGURANÇA da área imprimível (Elgin L42 Pro Full):
     * encolhe TODO o desenho para dentro da etiqueta, deixando esta margem em
     * mm nas 4 bordas (a área imprimível da L42 é menor que a etiqueta física
     * e as linhas cortavam ~2–3 mm na borda direita). Encolhe o TAMANHO
     * (fonte acompanha) — nunca desloca o conteúdo para fora. SEM dependência
     * da calibração (que continua aplicada por cima para compensação real).
     * Pré-visualização da tela passa SEM margem (o layout permanece fiel).
     */
    safeMarginMm?: number | { left?: number; right?: number; top?: number; bottom?: number }
  },
): Promise<HTMLCanvasElement> {
  const widthMm = Number(config?.width_mm) || 100
  const heightMm = Number(config?.height_mm) || 50
  // v0.0.697: supersampling ~3.7× (≈300 DPI na saída) para logo/texto sem
  // pixels visíveis na térmica. Mantém a proporção 1:1 no papel: o <img> da
  // folha continua fixado em mm, então a densidade extra só ganha nitidez.
  const scale = LABEL_SUPERSAMPLE

  let canvas = document.createElement('canvas')
  canvas.width = mmToDots(widthMm) * scale
  canvas.height = mmToDots(heightMm) * scale

  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  // 0.0.698: normaliza as variáveis TAMBÉM neste caminho unitário (usado pela
  // miniatura/LabelPreviewCanvas) — o lote (rasterizeLabelBatch) já normalizava,
  // mas aqui não: tokens {cliente}, {os_numero} etc. e datas ISO chegavam crus
  // ao preview. Paridade total: miniatura rasteriza exatamente o que imprime.
  const normVars = normalizeLabelVariables(vars || {})
  // 0.0.700: rastro do objeto de variables que chega ao rasterizador da
  // miniatura (LabelPreviewCanvas) — prova de que a miniatura usa o MESMO
  // objeto de dados do painel "DADOS QUE SERÃO IMPRESSOS".
  // 0.0.1427: a MINIATURA continua SEM margem de segurança (safeMarginMm só
  // entra na sessão de impressão térmica via LabelPrintSheet).
  console.log('[LABEL-OS] rasterizeLabelToCanvas (miniatura) — variables', {
    os_numero: normVars.os_numero,
    cliente: normVars.cliente,
    proposta: normVars.proposta,
    descricao_peca: normVars.descricao_peca,
    qt_pecas: normVars.qt_pecas,
    codigo: normVars.codigo,
    data: normVars.data,
    sequencial: normVars.sequencial,
    sequencial_total: normVars.sequencial_total,
  })

  // FONTE: aguarda document.fonts.ready antes de desenhar qualquer texto —
  // causa clássica de folha em branco / texto ausente.
  try {
    await ensureLabelFontsReady()
  } catch {
    /* segue com fallback */
  }

  // imageSmoothingQuality 'high' ANTES de qualquer drawImage: a logo entra
  // suavizada no canvas de alta densidade (essencial para não sair pixelada).
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  // 0.0.1422 — SEM ctx.filter: a calibração entra como GEOMETRIA por elemento
  // (applyCalibrationGeometry) ANTES do clamp e do auto-fit; medir = renderizar.
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.scale(scale, scale)

  const calGeo = getCalibrationGeometry(options?.calibration, options?.skipCalibration)

  // 0.0.1427 — MARGEM DE SEGURANÇA: geometria aplicada ANTES da calibração,
  // encolhendo todo o desenho para dentro da área imprimível (independente da
  // régua, que continua aplicada por cima). Encolhe o TAMANHO DO DESENHO
  // (uniforme, fonte acompanha) — nunca desloca o conteúdo para fora.
  // 0.0.1429 — margens POR BORDA: safeMarginMm pode vir como número (uniforme,
  // compatibilidade) ou como { left, right, top, bottom } em mm. O total de
  // folga por eixo é clampado para nunca consumir a etiqueta inteira
  // (máx. 40% do eixo em cada direção de leitura).
  const mm = (v: unknown): number => Math.max(0, Number(v) || 0)
  const maxAxisMm = Math.min(widthMm, heightMm) / 4
  const rawMargins =
    typeof options?.safeMarginMm === 'object' && options?.safeMarginMm !== null
      ? (options.safeMarginMm as { left?: number; right?: number; top?: number; bottom?: number })
      : {
          left: options?.safeMarginMm,
          right: options?.safeMarginMm,
          top: options?.safeMarginMm,
          bottom: options?.safeMarginMm,
        }
  const safeM = {
    left: Math.min(mm(rawMargins?.left), maxAxisMm),
    right: Math.min(mm(rawMargins?.right), maxAxisMm),
    top: Math.min(mm(rawMargins?.top), maxAxisMm),
    bottom: Math.min(mm(rawMargins?.bottom), maxAxisMm),
  }
  const hasSafeMargin = safeM.left + safeM.right + safeM.top + safeM.bottom > 0
  const safeScale = {
    x: widthMm > safeM.left + safeM.right ? (widthMm - safeM.left - safeM.right) / widthMm : 1,
    y: heightMm > safeM.top + safeM.bottom ? (heightMm - safeM.top - safeM.bottom) / heightMm : 1,
  }

  // Ordena por zIndex (texto por cima das caixas) e aplica as geometrias em
  // CADA elemento antes de qualquer medição/desenho: 1ª margem de segurança
  // (0.0.1427), depois calibração (comportamento anterior preservado).
  const sorted = [...(elements || [])]
    .sort((a, b) => (Number(a?.zIndex) || 0) - (Number(b?.zIndex) || 0))
    .map((el) => {
      if (!el) return el
      let out = el
      if (hasSafeMargin) out = applySafeMarginGeometry(out, safeScale, safeM)
      if (calGeo) out = applyCalibrationGeometry(out, calGeo)
      return out
    })

  // 0.0.1420 — LIMITE DE COLISÃO POR ELEMENTO: para cada elemento de texto,
  // calcula a altura efetiva até o topo do próximo elemento que se sobrepõe
  // na horizontal (mesma faixa x). Modelos salvos com caixas de altura maior
  // que o espaçamento entre linhas faziam o texto de uma linha invadir o da
  // linha seguinte (relato: linhas sobrepostas na etiqueta da OS). Com o
  // limite, o auto-fit encolhe/quebra o texto DENTRO do espaço livre.
  const collisionHeight = new Map<RasterizerLabelElement, number>()
  for (const a of sorted) {
    if (!a || a.type !== 'text') continue
    const ay = Number(a.y_mm) || 0
    const ax0 = Number(a.x_mm) || 0
    const ax1 = ax0 + (Number(a.width_mm) || 0)
    let limit = Number(a.height_mm) || 6
    for (const b of sorted) {
      if (!b || b === a) continue
      const by = Number(b.y_mm) || 0
      if (by <= ay + 0.2) continue
      const bx0 = Number(b.x_mm) || 0
      const bx1 = bx0 + (Number(b.width_mm) || 0)
      if (bx0 < ax1 - 0.3 && bx1 > ax0 + 0.3) {
        limit = Math.min(limit, by - ay)
      }
    }
    collisionHeight.set(a, Math.max(2, limit))
  }

  // PRÉ-CARREGA IMAGENS antes de desenhar.
  // v0.0.685: a fonte da imagem é SEMPRE o imageData (data URL do upload do
  // editor). O `content` era o NOME do arquivo ("Logo") — nunca uma URL — e por
  // isso a logo não saía no papel (nem no espelho, que usava o mesmo caminho).
  // Fallback: elementos de imagem sem fonte válida recebem a logo da empresa
  // (company_profile), pré-carregada uma única vez por lote.
  let companyImg = options?._companyLogoImg ?? null
  if (companyImg === null && options?.companyLogoUrl) {
    companyImg = await loadImageElement(options.companyLogoUrl)
  }
  const imageEls = sorted.filter((el) => el?.type === 'image')
  const imageMap = new Map<string, HTMLImageElement | null>()
  await Promise.all(
    imageEls.map(async (el) => {
      const src = resolveImageElementSrc(el, normVars, options?.isPreview)
      if (src) imageMap.set(el.id || src, await loadImageElement(src))
      else if (companyImg) imageMap.set(el.id || 'company-logo', companyImg)
    }),
  )

  for (const el of sorted) {
    if (options?.signal?.cancelled) return canvas
    if (!el) continue
    try {
      switch (el.type) {
        case 'text':
          drawTextElement(ctx, el, normVars, !!options?.isPreview, collisionHeight.get(el))
          break
        case 'rectangle':
        case 'square':
        case 'oblong':
        case 'ellipse':
          drawRectOrEllipse(ctx, el)
          break
        case 'line':
          drawRectOrEllipse(ctx, { ...el, fillColor: el.fillColor || '#000000' })
          break
        case 'barcode':
          drawBarcodeOnCanvas(ctx, el, normVars, !!options?.isPreview)
          break
        case 'qrcode':
          drawQrCodeOnCanvas(ctx, el, normVars, !!options?.isPreview)
          break
        case 'image': {
          const src = resolveImageElementSrc(el, normVars, !!options?.isPreview)
          const img = (src ? imageMap.get(el.id || src) : null) || companyImg
          if (img) {
            // 0.0.1420: a logo/imagem também é clampada à área útil da etiqueta
            const box = clampBoxToCanvas(
              ctx,
              mmToDots(Number(el.x_mm) || 0),
              mmToDots(Number(el.y_mm) || 0),
              mmToDots(Number(el.width_mm) || 10),
              mmToDots(Number(el.height_mm) || 10),
            )
            if (!box) break
            const { x, y, w, h } = box
            // Preserve logo aspect ratio within the box
            const ratio = Math.min(w / img.width, h / img.height)
            const dw = img.width * ratio
            const dh = img.height * ratio
            ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
          }
          break
        }
        default:
          break
      }
    } catch {
      /* não interrompe os demais elementos */
    }
  }

  // 0.0.1428/0.0.1429 — rotação 90° ATIVA no caminho de impressão térmica
  // (LabelPrintSheet passa rotate90: true): a folha sai retrato 2×4 (50×100
  // mm, mídia real da L42 Pro Full) com o conteúdo já na orientação do papel
  // — o driver não tem nada para girar.
  // 0.0.1432 — sentido do giro HORÁRIO (o anti-horário saía de cabeça para
  // baixo no papel — relato com foto): rotateCanvas90 inverteu o sentido.
  // O preview da tela (miniatura) rasteriza sem giro e NUNCA passa por aqui.
  if (options?.rotate90) {
    canvas = rotateCanvas90(canvas)
  }

  return canvas
}

// ---------------------------------------------------------------------------
// Lote: rasteriza N páginas (uma por cópia/variável) e devolve os dataURLs
// ---------------------------------------------------------------------------
export async function rasterizeLabelBatch(
  elements: RasterizerLabelElement[],
  variablesList: Record<string, string>[],
  config: RasterizerConfig,
  options?: {
    isPreview?: boolean
    calibration?: LabelCalibrationData
    skipCalibration?: boolean
    signal?: { cancelled?: boolean }
    companyLogoUrl?: string
    /** 0.0.1428 — giro 90° no caminho de impressão térmica (folha retrato 2×4);
     *  0.0.1432 — sentido HORÁRIO dentro de rotateCanvas90 */
    rotate90?: boolean
    /** 0.0.1427/0.0.1429 — margem de segurança (mm; número uniforme ou por borda) */
    safeMarginMm?: number | { left?: number; right?: number; top?: number; bottom?: number }
  },
): Promise<string[]> {
  // Uma única espera de fontes para todo o lote
  try {
    await ensureLabelFontsReady()
  } catch {
    /* fallback silencioso */
  }

  // Logo da empresa pré-carregada UMA vez para o lote inteiro (fallback das
  // imagens sem fonte). Se falhar, segue sem logo sem interromper o lote.
  let companyLogoImg: HTMLImageElement | null = null
  if (options?.companyLogoUrl) {
    try {
      companyLogoImg = await loadImageElement(options.companyLogoUrl)
    } catch {
      companyLogoImg = null
    }
  }

  const out: string[] = []
  for (const vars of variablesList) {
    if (options?.signal?.cancelled) break
    const normVars = normalizeLabelVariables(vars || {})
    // 0.0.700: rastro do lote de IMPRESSÃO — cada etiqueta do papel usa estas
    // variables (mesma fonte do painel do modal).
    console.log('[LABEL-OS] rasterizeLabelBatch (impressão) — variables', {
      // 0.0.1427: rastro da margem de segurança aplicada nesta sessão
      safe_margin_mm: (options as any)?.safeMarginMm ?? 0,
      os_numero: normVars.os_numero,
      cliente: normVars.cliente,
      proposta: normVars.proposta,
      descricao_peca: normVars.descricao_peca,
      qt_pecas: normVars.qt_pecas,
      codigo: normVars.codigo,
      data: normVars.data,
      sequencial: normVars.sequencial,
      sequencial_total: normVars.sequencial_total,
    })
    const canvas = await rasterizeLabelToCanvas(elements, normVars, config, {
      ...options,
      isPreview: !!options?.isPreview,
      _companyLogoImg: companyLogoImg,
    })
    out.push(canvas.toDataURL('image/png'))
  }
  return out
}
