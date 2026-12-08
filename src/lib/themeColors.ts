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

export interface BgColorOption {
  id: string
  name: string
  hex: string
  description: string
  themeHint?: 'light' | 'dark' | 'neutral'
}

export const PRESET_BG_PALETTES: BgColorOption[] = [
  {
    id: 'bg-padrao-azul',
    name: 'Padrão MRT (Azul Suave)',
    hex: '#F2F7FA',
    description: 'Fundo azul-claro suave alinhado à identidade visual da logo MRT Busmar',
    themeHint: 'light',
  },
  {
    id: 'bg-branco-puro',
    name: 'Branco Puro',
    hex: '#FFFFFF',
    description: 'Branco puro para máxima nitidez e contraste nos cartões e áreas de trabalho',
    themeHint: 'light',
  },
  {
    id: 'bg-gelo',
    name: 'Azul Gelo Técnico',
    hex: '#F0F5FA',
    description: 'Tom frio e técnico para visual contemporâneo industrial',
    themeHint: 'light',
  },
  {
    id: 'bg-cinza-tecnico',
    name: 'Cinza Grafite Claro',
    hex: '#EDF2F7',
    description: 'Cinza-azul claro inspirado em superfícies industriais usinadas',
    themeHint: 'light',
  },
  {
    id: 'bg-grafite-suave',
    name: 'Grafite Azul Noturno',
    hex: '#151E28',
    description: 'Grafite industrial escuro com nuances profundas de azul',
    themeHint: 'dark',
  },
  {
    id: 'bg-asfalto-escuro',
    name: 'Aço Carbono Azulado',
    hex: '#0F1722',
    description: 'Escuro industrial imersivo com alta legibilidade',
    themeHint: 'dark',
  },
]

export type LayoutStyleId =
  | 'sidebar-default'
  | 'sidebar-compact'
  | 'top-navigation'
  | 'cards-rounded'
  | 'compact-dense'
  | 'industrial-sharp'

export interface LayoutStyleOption {
  id: LayoutStyleId
  name: string
  description: string
  badge: string
}

export const LAYOUT_STYLE_OPTIONS: LayoutStyleOption[] = [
  {
    id: 'sidebar-default',
    name: 'Sidebar Clássica Expandida',
    description: 'Menu lateral completo com categorias e visualização tradicional MRT',
    badge: 'Padrão',
  },
  {
    id: 'sidebar-compact',
    name: 'Sidebar Ícones Compacta',
    description: 'Menu lateral recolhido focado em ícones para máximo espaço de trabalho',
    badge: 'Espaço',
  },
  {
    id: 'top-navigation',
    name: 'Navegação Superior (Topo)',
    description: 'Abas horizontais integradas no topo da tela com área útil ampliada',
    badge: 'Horizontal',
  },
  {
    id: 'cards-rounded',
    name: 'Cards Curvados & Modernos',
    description: 'Bordas arredondadas suaves (rounded-3xl) com sombras macias',
    badge: 'Moderno',
  },
  {
    id: 'compact-dense',
    name: 'Densidade Alta (Compacto)',
    description: 'Espaçamentos enxutos para visualização técnica e rápida de dados',
    badge: 'Produtivo',
  },
  {
    id: 'industrial-sharp',
    name: 'Reto Metalúrgico (Linhas Precisas)',
    description: 'Bordas mais retas e sólidas com foco em precisão industrial',
    badge: 'Industrial',
  },
]

export const PRESET_COLOR_PALETTES: ColorPreset[] = [
  {
    id: 'azul-busmar',
    name: 'Azul MRT Logo (Oficial)',
    hex: '#2070A0',
    description: 'Azul oficial da logo e marca MRT Busmar (#2070A0)',
  },
  {
    id: 'azul-profundo',
    name: 'Azul Petróleo Industrial',
    hex: '#1B5E86',
    description: 'Tom azul mais escuro e sóbrio de precisão mecânica',
  },
  {
    id: 'azul-marinho-tecnico',
    name: 'Azul Marinho Técnico',
    hex: '#164867',
    description: 'Tom profundo corporativo com alta densidade de contraste',
  },
  {
    id: 'azul-aco',
    name: 'Azul Aço Carbono',
    hex: '#2C5E7A',
    description: 'Equilíbrio entre azul metalúrgico e chapa laminada',
  },
  {
    id: 'azul-ciano-tecnico',
    name: 'Azul Cobalto CNC',
    hex: '#1D72B8',
    description: 'Azul vivo técnico de precisão industrial',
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
          resolve(null)
          return
        }

        let bestColor: { r: number; g: number; b: number } | null = null
        let highestScore = -1

        for (const bucket of bucketMap.values()) {
          const hsl = rgbToHsl(bucket.r, bucket.g, bucket.b)
          const satFactor = Math.max(0.2, hsl.s / 100)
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
 * Remove a folha de estilo dinâmica e redefine as variáveis CSS do elemento raiz.
 * Chamado ao trocar de usuário logado ou redefinir tema.
 */
export function clearDynamicThemeStyle() {
  const existing = document.getElementById('mrt-dynamic-theme-style')
  if (existing) {
    existing.textContent = ''
  }
}

/**
 * Aplica as variáveis CSS dinâmicas baseadas na cor primária hex
 */
export function applyThemePrimaryColor(hex: string) {
  const rgb = hexToRgb(hex)
  if (!rgb) return

  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b)
  const root = document.documentElement

  // Limpa imediatamente stylesheet anterior para garantir que não restem regras residuais
  clearDynamicThemeStyle()

  // Cor primária base
  root.style.setProperty('--primary', `${hsl.h} ${hsl.s}% ${hsl.l}%`)
  root.style.setProperty('--ring', `${hsl.h} ${hsl.s}% ${hsl.l}%`)
  root.style.setProperty('--sidebar-primary', `${hsl.h} ${hsl.s}% ${hsl.l}%`)
  root.style.setProperty('--sidebar-ring', `${hsl.h} ${hsl.s}% ${hsl.l}%`)

  // Cor primária mais escura (hover)
  const hoverHsl = { ...hsl, l: Math.max(15, hsl.l - 8) }
  root.style.setProperty('--primary-hover', `${hoverHsl.h} ${hoverHsl.s}% ${hoverHsl.l}%`)

  // Cores de acento suave
  const softHsl = { ...hsl, s: Math.min(hsl.s, 35), l: 94 }
  const softDarkHsl = { ...hsl, s: Math.min(hsl.s, 30), l: 22 }
  const borderHsl = { ...hsl, s: Math.min(hsl.s, 25), l: 86 }
  const borderDarkHsl = { ...hsl, s: Math.min(hsl.s, 20), l: 28 }

  // Variáveis shadcn --accent e --sidebar-accent
  root.style.setProperty('--accent', `${softHsl.h} ${softHsl.s}% 93%`)
  root.style.setProperty('--accent-foreground', `${hsl.h} ${hsl.s}% ${Math.min(hsl.l, 40)}%`)
  root.style.setProperty('--sidebar-accent', `${softHsl.h} ${softHsl.s}% 90%`)
  root.style.setProperty(
    '--sidebar-accent-foreground',
    `${hsl.h} ${hsl.s}% ${Math.min(hsl.l, 40)}%`,
  )

  root.style.setProperty('--mrt-soft', `${softHsl.h} ${softHsl.s}% ${softHsl.l}%`)
  root.style.setProperty('--mrt-soft-dark', `${softDarkHsl.h} ${softDarkHsl.s}% ${softDarkHsl.l}%`)
  root.style.setProperty('--mrt-border', `${borderHsl.h} ${borderHsl.s}% ${borderHsl.l}%`)
  root.style.setProperty(
    '--mrt-border-dark',
    `${borderDarkHsl.h} ${borderDarkHsl.s}% ${borderDarkHsl.l}%`,
  )

  // Armazena valor raw hex no CSS var para inline styles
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

  const softLightBg = `hsl(${softHsl.h} ${softHsl.s}% 95%)`
  const softDarkBg = `hsl(${softDarkHsl.h} ${softDarkHsl.s}% 20%)`
  const borderLight = `hsl(${borderHsl.h} ${borderHsl.s}% 85%)`
  const borderDark = `hsl(${borderDarkHsl.h} ${borderDarkHsl.s}% 28%)`

  dynamicStyleEl.textContent = `
    /* Sobrescrita dinâmica da cor primária do sistema */
    :root {
      --mrt-theme-primary: ${hex};
      --mrt-theme-hover: ${hoverHex};
      --mrt-theme-soft: ${softLightBg};
      --mrt-theme-border: ${borderLight};
      --accent: ${softHsl.h} ${softHsl.s}% 93% !important;
      --accent-foreground: ${hsl.h} ${hsl.s}% 35% !important;
      --sidebar-accent: ${softHsl.h} ${softHsl.s}% 90% !important;
      --sidebar-accent-foreground: ${hsl.h} ${hsl.s}% 35% !important;
    }
    .dark {
      --mrt-theme-soft: ${softDarkBg};
      --mrt-theme-border: ${borderDark};
      --accent: ${softDarkHsl.h} ${softDarkHsl.s}% 20% !important;
      --accent-foreground: hsl(${hsl.h} ${hsl.s}% 85%) !important;
      --sidebar-accent: ${softDarkHsl.h} ${softDarkHsl.s}% 18% !important;
      --sidebar-accent-foreground: hsl(${hsl.h} ${hsl.s}% 85%) !important;
    }

    /* Estados interativos em Menus, Dropdowns, Selects, Popovers e Commands.
       EXCEÇÃO [0.0.1247]: as abas DADOS/HISTÓRICO do cadastro da PS/OS
       (.proposal-tab-trigger) ficam FORA desta regra — o fundo quase branco
       com texto escuro tampava o rótulo branco delas (tablist azul). O hover
       sutil dessas abas é definido no main.css, escopado em .proposal-blue-
       theme / [role=tab].proposal-tab-trigger, e nada aqui as pinta. */
    [data-radix-collection-item]:not(.proposal-tab-trigger):hover,
    [data-radix-collection-item]:not(.proposal-tab-trigger):focus,
    [data-radix-collection-item]:not(.proposal-tab-trigger)[data-highlighted],
    [data-radix-collection-item]:not(.proposal-tab-trigger)[data-state=open],
    [role="option"]:hover,
    [role="option"]:focus,
    [role="option"][data-highlighted],
    [role="menuitem"]:hover,
    [role="menuitem"]:focus,
    [role="menuitem"][data-highlighted],
    [data-selected="true"] {
      background-color: ${softLightBg} !important;
      color: ${hex} !important;
    }
    .dark [data-radix-collection-item]:hover,
    .dark [data-radix-collection-item]:focus,
    .dark [data-radix-collection-item][data-highlighted],
    .dark [data-radix-collection-item][data-state=open],
    .dark [role="option"]:hover,
    .dark [role="option"]:focus,
    .dark [role="option"][data-highlighted],
    .dark [role="menuitem"]:hover,
    .dark [role="menuitem"]:focus,
    .dark [role="menuitem"][data-highlighted],
    .dark [data-selected="true"] {
      background-color: ${softDarkBg} !important;
      color: hsl(${hsl.h} ${hsl.s}% 80%) !important;
    }

    /* Cores principais */
    .bg-\\[\\#5B8C51\\] {
      background-color: ${hex} !important;
    }
    .hover\\:bg-\\[\\#3F6B37\\]:hover {
      background-color: ${hoverHex} !important;
    }
    .hover\\:bg-\\[\\#2E5028\\]:hover {
      background-color: ${hoverHex} !important;
    }
    .text-\\[\\#5B8C51\\] {
      color: ${hex} !important;
    }
    .hover\\:text-\\[\\#3F6B37\\]:hover {
      color: ${hoverHex} !important;
    }
    .hover\\:text-\\[\\#2E5028\\]:hover {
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
    .focus-visible\\:ring-\\[\\#5B8C51\\]:focus-visible {
      --tw-ring-color: ${hex} !important;
    }
    .focus-visible\\:border-\\[\\#5B8C51\\]:focus-visible {
      border-color: ${hex} !important;
    }

    /* Cores variantes de destaque escuro */
    .bg-\\[\\#3F6B37\\] {
      background-color: ${hoverHex} !important;
    }
    .text-\\[\\#3F6B37\\] {
      color: ${hoverHex} !important;
    }
    .border-\\[\\#3F6B37\\] {
      border-color: ${hoverHex} !important;
    }
    .dark .text-\\[\\#8FC982\\],
    .dark .text-\\[\\#9AD88F\\],
    .dark .text-\\[\\#81C784\\] {
      color: hsl(${hsl.h} ${hsl.s}% 70%) !important;
    }

    /* Tons suaves de fundo (badges, hover de itens) */
    .bg-\\[\\#EDF4E9\\] {
      background-color: ${softLightBg} !important;
    }
    .dark .bg-\\[\\#EDF4E9\\] {
      background-color: ${softDarkBg} !important;
    }
    .hover\\:bg-\\[\\#EDF4E9\\]:hover {
      background-color: ${softLightBg} !important;
    }
    .dark .hover\\:bg-\\[\\#EDF4E9\\]:hover {
      background-color: ${softDarkBg} !important;
    }
    .bg-\\[\\#E7F0E2\\] {
      background-color: hsl(${softHsl.h} ${softHsl.s}% 92%) !important;
    }
    .dark .bg-\\[\\#E7F0E2\\] {
      background-color: hsl(${softDarkHsl.h} ${softDarkHsl.s}% 16%) !important;
    }
    .bg-\\[\\#E5F2E1\\] {
      background-color: ${softLightBg} !important;
    }
    .dark .bg-\\[\\#E5F2E1\\] {
      background-color: ${softDarkBg} !important;
    }

    /* Tons de fundo do layout (painel e página) */
    body {
      background-color: var(--mrt-custom-bg, #F2F7FA) !important;
    }
    .dark body {
      background-color: var(--mrt-custom-bg, #111A24) !important;
    }
    .bg-\\[\\#F4F8F2\\],
    .bg-\\[\\#F2F7F0\\],
    .bg-\\[\\#F4F7F2\\],
    .bg-\\[\\#F8FAF7\\],
    .bg-\\[\\#FAFCF9\\],
    .bg-\\[\\#FAFDF9\\],
    .bg-\\[\\#E8F2E4\\],
    .bg-\\[\\#D6E8CF\\],
    .bg-\\[\\#F6FAF4\\]\\/40,
    .bg-\\[\\#FCFDFC\\],
    .bg-\\[\\#F2F7FA\\] {
      background-color: var(--mrt-custom-bg, #F2F7FA) !important;
    }
    .dark .bg-\\[\\#121611\\],
    .dark .bg-\\[\\#161B14\\],
    .dark .bg-\\[\\#161D14\\],
    .dark .bg-\\[\\#1A2018\\],
    .dark .bg-\\[\\#1E251B\\],
    .dark .bg-\\[\\#1E251C\\],
    .dark .bg-\\[\\#111A24\\] {
      background-color: var(--mrt-custom-bg, #111A24) !important;
    }

    /* Bordas de destaque */
    .border-\\[\\#8FB887\\] {
      border-color: ${borderLight} !important;
    }
    .dark .border-\\[\\#8FB887\\] {
      border-color: ${borderDark} !important;
    }
    .hover\\:border-\\[\\#8FB887\\]:hover {
      border-color: ${borderLight} !important;
    }
    .border-\\[\\#DCE8D6\\] {
      border-color: hsl(${hsl.h} ${Math.min(hsl.s, 20)}% 88%) !important;
    }
    .dark .border-\\[\\#2C3629\\] {
      border-color: hsl(${hsl.h} 12% 20%) !important;
    }
    .border-\\[\\#C8DBC0\\] {
      border-color: hsl(${hsl.h} ${Math.min(hsl.s, 20)}% 82%) !important;
    }

    /* Badge ativa / elementos com borda de acento */
    .border-\\[\\#8FB887\\]\\/50 {
      border-color: hsl(${borderHsl.h} ${borderHsl.s}% 85% / 0.5) !important;
    }
    .border-\\[\\#8FB887\\]\\/40 {
      border-color: hsl(${borderHsl.h} ${borderHsl.s}% 85% / 0.4) !important;
    }
    .dark .border-\\[\\#4B5E46\\] {
      border-color: hsl(${borderDarkHsl.h} ${borderDarkHsl.s}% 30%) !important;
    }

    /* Focos e anéis */
    .focus-visible\\:ring-\\[\\#8FB887\\]:focus-visible {
      --tw-ring-color: ${borderLight} !important;
    }
    .ring-\\[\\#5B8C51\\]\\/20 {
      --tw-ring-color: hsl(${hsl.h} ${hsl.s}% ${hsl.l}% / 0.2) !important;
    }
    .shadow-\\[0_4px_12px_rgba\\(91\\,140\\,81\\,0\\.25\\)\\] {
      box-shadow: 0 4px 12px hsl(${hsl.h} ${hsl.s}% ${hsl.l}% / 0.25) !important;
    }
    .shadow-\\[0_4px_12px_rgba\\(91\\,140\\,81\\,0\\.2\\)\\] {
      box-shadow: 0 4px 12px hsl(${hsl.h} ${hsl.s}% ${hsl.l}% / 0.2) !important;
    }
    .shadow-\\[0_4px_14px_rgba\\(91\\,140\\,81\\,0\\.25\\)\\] {
      box-shadow: 0 4px 14px hsl(${hsl.h} ${hsl.s}% ${hsl.l}% / 0.25) !important;
    }
    .shadow-\\[0_2px_8px_rgba\\(91\\,140\\,81\\,0\\.25\\)\\] {
      box-shadow: 0 2px 8px hsl(${hsl.h} ${hsl.s}% ${hsl.l}% / 0.25) !important;
    }
    .shadow-\\[0_8px_20px_rgba\\(91\\,140\\,81\\,0\\.3\\)\\] {
      box-shadow: 0 8px 20px hsl(${hsl.h} ${hsl.s}% ${hsl.l}% / 0.3) !important;
    }
    .shadow-\\[0_4px_20px_rgba\\(91\\,140\\,81\\,0\\.06\\)\\],
    .shadow-\\[0_4px_20px_rgba\\(91\\,140\\,81\\,0\\.05\\)\\],
    .shadow-\\[0_4px_20px_rgba\\(91\\,140\\,81\\,0\\.04\\)\\],
    .shadow-\\[0_4px_20px_rgba\\(91\\,140\\,81\\,0\\.1\\)\\],
    .shadow-\\[0_4px_24px_rgba\\(91\\,140\\,81\\,0\\.1\\)\\],
    .shadow-\\[0_2px_12px_rgba\\(91\\,140\\,81\\,0\\.04\\)\\] {
      box-shadow: 0 4px 20px hsl(${hsl.h} ${hsl.s}% ${hsl.l}% / 0.08) !important;
    }  `
}

/**
 * Tokens de tema padrão da identidade visual MRT Busmar
 * Baseados na tela de referência /relatorios/financeiro (azul #2070A0)
 */
export const MRT_THEME = {
  primary: '#2070A0',
  primaryHover: '#185B84',
  primaryDark: '#144B6D',
  primarySoft: '#EBF3F8',
  primarySoftBorder: '#BBD5E8',
  textMain: '#1B2A38',
  textMuted: '#5A6D80',
  cardBorder: '#D6E3EE',
  tableHeaderBg: 'bg-[#2070A0] text-white',
  tableRowHover: 'hover:bg-[#F1F6FA] dark:hover:bg-[#0F172A]',
  badgeOutline: 'bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] border-[#2070A0]/30',
  summaryCardBorder: 'border-[#2070A0]/30',
  summaryCardTitle: 'text-[#2070A0] dark:text-[#6DB8E8]',
  filterBarBg: 'bg-gradient-to-r from-[#2070A0] to-[#185B84]',
} as const
