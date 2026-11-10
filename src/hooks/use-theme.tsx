import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import pb from '@/lib/pocketbase/client'
import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'
import {
  applyThemePrimaryColor,
  clearDynamicThemeStyle,
  extractDominantColorFromImage,
} from '@/lib/themeColors'

export type ThemeMode = 'light' | 'dark'

export interface ThemeContextType {
  mode: ThemeMode
  setMode: (mode: ThemeMode) => Promise<void>
  primaryColor: string
  colorSource: 'default' | 'logo' | 'palette' | 'custom'
  setPrimaryColor: (
    color: string,
    source: 'palette' | 'custom' | 'logo' | 'default',
  ) => Promise<void>
  bgColor: string
  setBgColor: (color: string) => Promise<void>
  layoutStyle: string
  setLayoutStyle: (layout: string) => Promise<void>
  applyLogoDominantColor: (logoUrlOrData?: string) => Promise<string | null>
  resetToDefaultColor: () => Promise<void>
  isExtractingLogoColor: boolean
}

export const DEFAULT_PRIMARY_COLOR = '#2070A0'
export const DEFAULT_BG_COLOR = '#F2F7FA'
export const DEFAULT_LAYOUT_STYLE = 'sidebar-default'
const LOCAL_STORAGE_THEME_KEY = 'mrt_busmar_theme_mode'
const LOCAL_STORAGE_COLOR_KEY = 'mrt_busmar_primary_color'
const LOCAL_STORAGE_BG_KEY = 'mrt_busmar_bg_color'
const LOCAL_STORAGE_LAYOUT_KEY = 'mrt_busmar_layout_style'

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_THEME_KEY)
    if (saved === 'dark' || saved === 'light') return saved
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark'
    }
    return 'light'
  })

  const [primaryColor, setPrimaryColorState] = useState<string>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_COLOR_KEY)
    // Se o usuário tinha verde antigo ou variação não padronizada em cache, migra automaticamente para o azul #2070A0
    if (
      !saved ||
      saved.toUpperCase() === '#5B8C51' ||
      saved.toUpperCase() === '#3F6B37' ||
      saved.toUpperCase() === '#2B5E86'
    ) {
      return DEFAULT_PRIMARY_COLOR
    }
    return saved
  })
  const [bgColor, setBgColorState] = useState<string>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_BG_KEY)
    const greenBgs = [
      '#F4F8F2',
      '#F2F7F0',
      '#F4F7F2',
      '#F8FAF7',
      '#FAFCF9',
      '#FAFDF9',
      '#E8F2E4',
      '#D6E8CF',
      '#EDF4E9',
      '#F0F5EE',
    ]
    if (saved && greenBgs.includes(saved.toUpperCase())) {
      return DEFAULT_BG_COLOR
    }
    return saved || DEFAULT_BG_COLOR
  })
  const [layoutStyle, setLayoutStyleState] = useState<string>(() => {
    return localStorage.getItem(LOCAL_STORAGE_LAYOUT_KEY) || DEFAULT_LAYOUT_STYLE
  })
  const [colorSource, setColorSource] = useState<'default' | 'logo' | 'palette' | 'custom'>(
    'default',
  )
  const [isExtractingLogoColor, setIsExtractingLogoColor] = useState(false)

  // Guarda o ID do usuário para detectar trocas imediatas de login/logout
  const currentUserIdRef = useRef<string | null>(pb.authStore.record?.id || null)

  // Sincroniza classe .dark no HTML root
  useEffect(() => {
    const root = document.documentElement
    if (mode === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
    localStorage.setItem(LOCAL_STORAGE_THEME_KEY, mode)
  }, [mode])

  // Aplica a cor primária dinâmica com remoção de qualquer estilo anterior
  useEffect(() => {
    applyThemePrimaryColor(primaryColor)
    localStorage.setItem(LOCAL_STORAGE_COLOR_KEY, primaryColor)
  }, [primaryColor])

  // Aplica a cor de fundo customizada e estilo de layout no elemento raiz
  useEffect(() => {
    const root = document.documentElement
    const effectiveBg = bgColor && bgColor !== 'default' ? bgColor : DEFAULT_BG_COLOR
    root.style.setProperty('--mrt-custom-bg', effectiveBg)
    document.body.style.backgroundColor = effectiveBg
    localStorage.setItem(LOCAL_STORAGE_BG_KEY, effectiveBg)
  }, [bgColor])

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-layout-style', layoutStyle)
    localStorage.setItem(LOCAL_STORAGE_LAYOUT_KEY, layoutStyle)
  }, [layoutStyle])

  // Resolve e aplica o tema para o usuário atual com fallback para Minha Empresa -> verde padrão
  const resolveAndApplySettings = useCallback(async () => {
    try {
      const user = pb.authStore.record as any

      // 1. Modo escuro / claro: prioridade do usuário logado
      if (
        user?.theme_preference &&
        (user.theme_preference === 'dark' || user.theme_preference === 'light')
      ) {
        setModeState(user.theme_preference)
      }

      // 2. Cor do tema, cor de fundo e estilo de layout:
      if (user?.bg_color) {
        setBgColorState(user.bg_color)
      }
      if (user?.layout_style) {
        setLayoutStyleState(user.layout_style)
      }

      // - Se o usuário logado tem cor salva, usa a dele (se não for verde antigo)
      if (
        user?.primary_color &&
        user.primary_color !== '#5B8C51' &&
        user.primary_color !== '#3F6B37'
      ) {
        const resolvedColor =
          user.primary_color === '#2B5E86' ? DEFAULT_PRIMARY_COLOR : user.primary_color
        setPrimaryColorState(resolvedColor)
        setColorSource(user.color_source || 'custom')
        applyThemePrimaryColor(resolvedColor)
        return
      }

      // - Fallback: configurações da empresa (Minha Empresa)
      const profile = await getCompanyProfile()
      if (profile?.primary_color) {
        setPrimaryColorState(profile.primary_color)
        setColorSource((profile.color_source as any) || 'custom')
        applyThemePrimaryColor(profile.primary_color)
        return
      }

      // - Se a empresa tem logo mas não cor explícita, tenta extrair da logo
      if (profile?.logo) {
        const logoUrl = getCompanyLogoUrl(profile)
        if (logoUrl) {
          const extracted = await extractDominantColorFromImage(logoUrl)
          if (extracted) {
            setPrimaryColorState(extracted)
            setColorSource('logo')
            applyThemePrimaryColor(extracted)
            return
          }
        }
      }

      // - Fallback final: azul padrão MRT Busmar da logo
      setPrimaryColorState(DEFAULT_PRIMARY_COLOR)
      setColorSource('default')
      applyThemePrimaryColor(DEFAULT_PRIMARY_COLOR)
    } catch (err) {
      console.warn('Falha ao resolver configurações de tema:', err)
    }
  }, [])

  // Inicializa na montagem e ouve trocas de usuário no PocketBase authStore
  useEffect(() => {
    resolveAndApplySettings()

    const unsubAuth = pb.authStore.onChange((_token, model) => {
      const newUserId = model?.id || null
      if (newUserId !== currentUserIdRef.current) {
        currentUserIdRef.current = newUserId
        // Limpa a folha de estilo anterior antes de aplicar a nova do usuário que entrou
        clearDynamicThemeStyle()
        resolveAndApplySettings()
      }
    })

    return () => {
      unsubAuth()
    }
  }, [resolveAndApplySettings])

  // Ouve atualizações em tempo real no usuário logado
  useEffect(() => {
    const currentUserId = pb.authStore.record?.id
    if (!currentUserId) return

    let mounted = true
    const unsubPromise = pb.collection('users').subscribe(currentUserId, (e) => {
      if (!mounted) return
      if (e.action === 'update') {
        const rec = e.record as any
        if (rec.theme_preference === 'dark' || rec.theme_preference === 'light') {
          setModeState(rec.theme_preference)
        }
        if (rec.primary_color) {
          setPrimaryColorState(rec.primary_color)
          setColorSource(rec.color_source || 'custom')
          applyThemePrimaryColor(rec.primary_color)
        }
        if (rec.bg_color) {
          setBgColorState(rec.bg_color)
        }
        if (rec.layout_style) {
          setLayoutStyleState(rec.layout_style)
        }
      }
    })

    return () => {
      mounted = false
      unsubPromise.then((unsub) => unsub()).catch(() => {})
    }
  }, [])

  // Altera o modo dark / light e persiste no perfil do usuário no PocketBase
  const setMode = useCallback(async (newMode: ThemeMode) => {
    setModeState(newMode)
    localStorage.setItem(LOCAL_STORAGE_THEME_KEY, newMode)

    const user = pb.authStore.record
    if (user?.id) {
      try {
        await pb.collection('users').update(user.id, {
          theme_preference: newMode,
        })
      } catch (err) {
        console.warn('Não foi possível salvar preferência de tema no servidor:', err)
      }
    }
  }, [])

  // Altera a cor primária e salva na personalização do usuário logado (com fallback seguro)
  const setPrimaryColor = useCallback(
    async (color: string, source: 'palette' | 'custom' | 'logo' | 'default') => {
      setPrimaryColorState(color)
      setColorSource(source)
      applyThemePrimaryColor(color)
      localStorage.setItem(LOCAL_STORAGE_COLOR_KEY, color)

      const user = pb.authStore.record
      if (user?.id) {
        try {
          await pb.collection('users').update(user.id, {
            primary_color: color,
            color_source: source,
          })
        } catch (err) {
          console.warn('Erro ao salvar personalização de cor no usuário:', err)
        }
      }
    },
    [],
  )

  // Altera a cor de fundo e persiste no perfil do usuário
  const setBgColor = useCallback(async (color: string) => {
    const effective = color && color !== 'default' ? color : DEFAULT_BG_COLOR
    setBgColorState(effective)
    document.documentElement.style.setProperty('--mrt-custom-bg', effective)
    document.body.style.backgroundColor = effective
    localStorage.setItem(LOCAL_STORAGE_BG_KEY, effective)
    const user = pb.authStore.record
    if (user?.id) {
      try {
        await pb.collection('users').update(user.id, {
          bg_color: effective,
        })
      } catch (err) {
        console.warn('Erro ao salvar cor de fundo no usuário:', err)
      }
    }
  }, [])

  // Altera o estilo do layout e persiste no perfil do usuário
  const setLayoutStyle = useCallback(async (layout: string) => {
    setLayoutStyleState(layout)
    document.documentElement.setAttribute('data-layout-style', layout)
    localStorage.setItem(LOCAL_STORAGE_LAYOUT_KEY, layout)
    const user = pb.authStore.record
    if (user?.id) {
      try {
        await pb.collection('users').update(user.id, {
          layout_style: layout,
        })
      } catch (err) {
        console.warn('Erro ao salvar layout no usuário:', err)
      }
    }
  }, [])

  // Redefine a cor para o padrão do sistema / empresa
  const resetToDefaultColor = useCallback(async () => {
    try {
      const profile = await getCompanyProfile()
      const fallbackColor = profile?.primary_color || DEFAULT_PRIMARY_COLOR
      await setPrimaryColor(fallbackColor, 'default')
    } catch {
      await setPrimaryColor(DEFAULT_PRIMARY_COLOR, 'default')
    }
  }, [setPrimaryColor])

  // Extrai e aplica a cor predominante da logo salva na empresa ou imagem fornecida
  const applyLogoDominantColor = useCallback(
    async (logoUrlOrData?: string): Promise<string | null> => {
      setIsExtractingLogoColor(true)
      try {
        let src = logoUrlOrData
        if (!src) {
          const profile = await getCompanyProfile()
          src = getCompanyLogoUrl(profile) || undefined
        }

        if (!src) return null

        const extracted = await extractDominantColorFromImage(src)
        if (extracted) {
          await setPrimaryColor(extracted, 'logo')
          return extracted
        }
        return null
      } finally {
        setIsExtractingLogoColor(false)
      }
    },
    [setPrimaryColor],
  )

  return (
    <ThemeContext.Provider
      value={{
        mode,
        setMode,
        primaryColor,
        colorSource,
        setPrimaryColor,
        bgColor,
        setBgColor,
        layoutStyle,
        setLayoutStyle,
        applyLogoDominantColor,
        resetToDefaultColor,
        isExtractingLogoColor,
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme deve ser usado dentro de um ThemeProvider')
  }
  return context
}
