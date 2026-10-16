// Utilitários de cor e tema para MRT Busmar

export interface RgbColor {
  r: number
  g: number
  b: number
}

export interface HslColor {
  h: number
  s: number
  l: number
}

export function hexToRgb(hex: string): RgbColor | null {
  const clean = hex.replace('#', '').trim()
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16)
    const g = parseInt(clean[1] + clean[1], 16)
    const b = parseInt(clean[2] + clean[2], 16)
    return isNaN(r) || isNaN(g) || isNaN(b) ? null : { r, g, b }
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16)
    const g = parseInt(clean.slice(2, 4), 16)
    const b = parseInt(clean.slice(4, 6), 16)
    return isNaN(r) || isNaN(g) || isNaN(b) ? null : { r, g, b }
  }
  return null
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => {
    const clamped = Math.max(0, Math.min(255, Math.round(n)))
    return clamped.toString(16).padStart(2, '0')
  }
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase()
}

export function rgbToHsl(r: number, g: number, b: number): HslColor {
  const rNorm = r / 255
  const gNorm = g / 255
  const bNorm = b / 255
  const max = Math.max(rNorm, gNorm, bNorm)
  const min = Math.min(rNorm, gNorm, bNorm)
  let h = 0
  let s = 0
  const l = (max + min) / 2

  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case rNorm:
        h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0)
        break
      case gNorm:
        h = (bNorm - rNorm) / d + 2
        break
      case bNorm:
        h = (rNorm - gNorm) / d + 4
        break
    }
    h /= 6
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  }
}

export function hslToCssString(hsl: HslColor): string {
  return `${hsl.h} ${hsl.s}% ${hsl.l}%`
}

/**
 * Paletas sugeridas: tons naturais, industriais e complementares
 */
export interface ColorPreset {
  id: string
  name: string
  hex: string
  description: string
}

export const PRESET_COLOR_PALETTES: ColorPreset[] = [
  {
    id: 'verde-busmar',
    name: 'Verde MRT (Original)',
    hex: '#5B8C51',
    description: 'Tom verde natural característico da marca MRT Busmar',
  },
  {
    id: 'verde-floresta',
    name: 'Verde Floresta',
    hex: '#2E6F40',
    description: 'Verde escuro profundo e equilibrado',
  },
  {
    id: 'verde-oliva',
    name: 'Verde Oliva Industrial',
    hex: '#556B2F',
    description: 'Tom clássico metalúrgico e militar',
  },
  {
    id: 'verde-esmeralda',
    name: 'Esmeralda Metálico',
    hex: '#1D7A68',
    description: 'Verde azulado elegante de alta visibilidade',
  },
  {
    id: 'azul-industrial',
    name: 'Azul Industrial CNC',
    hex: '#2B5E86',
    description: 'Azul técnico sóbrio de precisão mecânica',
  },
  {
    id: 'aco-grafite',
    name: 'Grafite Aço Carbono',
    hex: '#4A5568',
    description: 'Cinza grafite neutro com inspiração em chapas laminadas',
  },
  {
    id: 'cobre-laser',
    name: 'Cobre Corte Laser',
    hex: '#A3532C',
    description: 'Tom terroso de chama de corte e conformação a quente',
  },
]

/**
 * Extrai a cor predominante de uma imagem via Canvas HTML5
 * Descarta pixels transparentes, muito brancos (fundo) e muito escuros (quase preto puro).
 */
export async function extractDominantColorFromImage(
  imageUrlOrData: string,
): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'Anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(null)
          return
        }

        // Reduz a imagem para amostrar com boa performance
        const maxDim = 80
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const w = Math.max(10, Math.floor(img.width * scale))
        const h = Math.max(10, Math.floor(img.height * scale))

        canvas.width = w
        canvas.height = h
        ctx.drawImage(img, 0, 0, w, h)

        const imgData = ctx.getImageData(0, 0, w, h)
        const data = imgData.data

        const bucketMap = new Map<string, { r: number; g: number; b: number; count: number }>()

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          const a = data[i + 3]

          // Ignora transparente
          if (a < 128) continue

          // Ignora brancos e quase brancos (fundo comum de logotipo)
          if (r > 240 && g > 240 && b > 240) continue

          // Ignora preto quase absoluto se houver outras cores
          if (r < 20 && g < 20 && b < 20) continue

          // Agrupa em passos de 16 para formar buckets
          const qR = Math.round(r / 16) * 16
          const qG = Math.round(g / 16) * 16
          const qB = Math.round(b / 16) * 16
          const key = `${qR}-${qG}-${qB}`

          const existing = bucketMap.get(key)
          if (existing) {
            existing.count += 1
          } else {
            bucketMap.set(key, { r: qR, g: qG, b: qB, count: 1 })
          }
        }

        if (bucketMap.size === 0) {
          // Fallback se a imagem inteira for branca ou transparente
          resolve(null)
          return
        }

        // Encontra o bucket com maior saturação e frequência
        let bestColor: { r: number; g: number; b: number } | null = null
        let highestScore = -1

        for (const bucket of bucketMap.values()) {
          const hsl = rgbToHsl(bucket.r, bucket.g, bucket.b)
          // Dá preferência a cores com boa saturação (evita cinzas mortos de fundo)
          // Score = contagem * (saturação ponderada)
          const satFactor = Math.max(0.2, hsl.s / 100)
          // Penaliza se for muito claro (> 90%) ou muito escuro (< 10%)
          const lightFactor = hsl.l > 15 && hsl.l < 85 ? 1 : 0.4
          const score = bucket.count * satFactor * lightFactor

          if (score > highestScore) {
            highestScore = score
            bestColor = bucket
          }
        }

        if (bestColor) {
          resolve(rgbToHex(bestColor.r, bestColor.g, bestColor.b))
        } else {
          resolve(null)
        }
      } catch (err) {
        console.warn('Falha ao extrair cor predominante da imagem:', err)
        resolve(null)
      }
    }

    img.onerror = () => {
      resolve(null)
    }

    img.src = imageUrlOrData
  })
}

/**
 * Aplica as variáveis CSS dinâmicas baseadas na cor primária hex
 */
export function applyThemePrimaryColor(hex: string) {
  const rgb = hexToRgb(hex)
  if (!rgb) return

  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b)
  const root = document.documentElement

  // Cor primária base
  root.style.setProperty('--primary', `${hsl.h} ${hsl.s}% ${hsl.l}%`)
  root.style.setProperty('--ring', `${hsl.h} ${hsl.s}% ${hsl.l}%`)
  root.style.setProperty('--sidebar-primary', `${hsl.h} ${hsl.s}% ${hsl.l}%`)
  root.style.setProperty('--sidebar-ring', `${hsl.h} ${hsl.s}% ${hsl.l}%`)

  // Cor primária mais escura (hover)
  const hoverHsl = { ...hsl, l: Math.max(15, hsl.l - 8) }
  root.style.setProperty('--primary-hover', `${hoverHsl.h} ${hoverHsl.s}% ${hoverHsl.l}%`)

  // Cores de acento suave (fundos de badges, botões secundários)
  const softHsl = { ...hsl, s: Math.min(hsl.s, 35), l: 94 }
  const softDarkHsl = { ...hsl, s: Math.min(hsl.s, 30), l: 22 }
  const borderHsl = { ...hsl, s: Math.min(hsl.s, 25), l: 86 }
  const borderDarkHsl = { ...hsl, s: Math.min(hsl.s, 20), l: 28 }

  root.style.setProperty('--mrt-soft', `${softHsl.h} ${softHsl.s}% ${softHsl.l}%`)
  root.style.setProperty('--mrt-soft-dark', `${softDarkHsl.h} ${softDarkHsl.s}% ${softDarkHsl.l}%`)
  root.style.setProperty('--mrt-border', `${borderHsl.h} ${borderHsl.s}% ${borderHsl.l}%`)
  root.style.setProperty(
    '--mrt-border-dark',
    `${borderDarkHsl.h} ${borderDarkHsl.s}% ${borderDarkHsl.l}%`,
  )

  // Armazena valor raw hex no CSS var para inline styles se necessário
  root.style.setProperty('--mrt-primary-hex', hex)
  const hoverHex = rgbToHex(
    Math.max(0, rgb.r - 28),
    Math.max(0, rgb.g - 28),
    Math.max(0, rgb.b - 28),
  )
  root.style.setProperty('--mrt-primary-hover-hex', hoverHex)

  // Injeta ou atualiza folha de estilos dinâmica para cobrir regras de classes arbitrárias
  let dynamicStyleEl = document.getElementById('mrt-dynamic-theme-style') as HTMLStyleElement | null
  if (!dynamicStyleEl) {
    dynamicStyleEl = document.createElement('style')
    dynamicStyleEl.id = 'mrt-dynamic-theme-style'
    document.head.appendChild(dynamicStyleEl)
  }

  // Sobrescreve as classes com a cor primária dinâmica com especificidade adequada
  dynamicStyleEl.textContent = `
    /* Sobrescrita dinâmica da cor primária do sistema */
    .bg-\\[\\#5B8C51\\] {
      background-color: ${hex} !important;
    }
    .hover\\:bg-\\[\\#3F6B37\\]:hover {
      background-color: ${hoverHex} !important;
    }
    .text-\\[\\#5B8C51\\] {
      color: ${hex} !important;
    }
    .hover\\:text-\\[\\#3F6B37\\]:hover {
      color: ${hoverHex} !important;
    }
    .border-\\[\\#5B8C51\\] {
      border-color: ${hex} !important;
    }
    .ring-\\[\\#5B8C51\\] {
      --tw-ring-color: ${hex} !important;
    }
    .focus\\:ring-\\[\\#5B8C51\\]:focus {
      --tw-ring-color: ${hex} !important;
    }
  `
}
