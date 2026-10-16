import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import pb from '@/lib/pocketbase/client'
import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'
import { applyThemePrimaryColor, extractDominantColorFromImage } from '@/lib/themeColors'

export type ThemeMode = 'light' | 'dark'

export interface ThemeContextType {
  mode: ThemeMode
  setMode: (mode: ThemeMode) => Promise<void>
  primaryColor: string
  colorSource: 'default' | 'logo' | 'palette' | 'custom'
  setPrimaryColor: (color: string, source: 'palette' | 'custom' | 'logo') => Promise<void>
  applyLogoDominantColor: (logoUrlOrData?: string) => Promise<string | null>
  isExtractingLogoColor: boolean
}

const DEFAULT_PRIMARY = '#5B8C51'
const LOCAL_STORAGE_THEME_KEY = 'mrt_busmar_theme_mode'
const LOCAL_STORAGE_COLOR_KEY = 'mrt_busmar_primary_color'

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
    return localStorage.getItem(LOCAL_STORAGE_COLOR_KEY) || DEFAULT_PRIMARY
  })
  const [colorSource, setColorSource] = useState<'default' | 'logo' | 'palette' | 'custom'>(
    'default',
  )
  const [isExtractingLogoColor, setIsExtractingLogoColor] = useState(false)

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

  // Aplica a cor primária em CSS Vars
  useEffect(() => {
    applyThemePrimaryColor(primaryColor)
    localStorage.setItem(LOCAL_STORAGE_COLOR_KEY, primaryColor)
  }, [primaryColor])

  // Carrega configuração de cor da empresa e preferência do usuário logado, além de ouvir realtime
  useEffect(() => {
    let mounted = true
    async function initSettings() {
      try {
        // 1. Preferência de tema do usuário logado (se autenticado no PB)
        const user = pb.authStore.record as any
        if (
          user?.theme_preference &&
          (user.theme_preference === 'dark' || user.theme_preference === 'light')
        ) {
          if (mounted) setModeState(user.theme_preference)
        }

        // 2. Cor configurada na Minha Empresa
        const profile = await getCompanyProfile()
        if (!mounted || !profile) return

        if (profile.primary_color) {
          setPrimaryColorState(profile.primary_color)
          setColorSource((profile.color_source as any) || 'custom')
          applyThemePrimaryColor(profile.primary_color)
        } else if (profile.logo) {
          // Se não há cor explícita salva mas existe logo, extrai a cor predominante
          const logoUrl = getCompanyLogoUrl(profile)
          if (logoUrl) {
            const extracted = await extractDominantColorFromImage(logoUrl)
            if (extracted && mounted) {
              setPrimaryColorState(extracted)
              setColorSource('logo')
              applyThemePrimaryColor(extracted)
            }
          }
        }
      } catch (err) {
        console.warn('Falha ao inicializar configurações de tema:', err)
      }
    }

    initSettings()

    // Subscrição em tempo real para mudanças na empresa (troca de cor ou logo por outros usuários/abas)
    const unsubscribePromise = pb.collection('company_profile').subscribe('*', (e) => {
      if (!mounted) return
      if (e.action === 'create' || e.action === 'update') {
        const rec = e.record as any
        if (rec.primary_color) {
          setPrimaryColorState(rec.primary_color)
          setColorSource(rec.color_source || 'custom')
          applyThemePrimaryColor(rec.primary_color)
          localStorage.setItem(LOCAL_STORAGE_COLOR_KEY, rec.primary_color)
        }
      }
    })

    return () => {
      mounted = false
      unsubscribePromise.then((unsub) => unsub()).catch(() => {})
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

  // Altera a cor primária e salva nas configs da empresa
  const setPrimaryColor = useCallback(
    async (color: string, source: 'palette' | 'custom' | 'logo') => {
      setPrimaryColorState(color)
      setColorSource(source)
      applyThemePrimaryColor(color)
      localStorage.setItem(LOCAL_STORAGE_COLOR_KEY, color)

      try {
        const profile = await getCompanyProfile()
        if (profile) {
          await pb.collection('company_profile').update(profile.id, {
            primary_color: color,
            color_source: source,
          })
        }
      } catch (err) {
        console.warn('Erro ao salvar cor primária no company_profile:', err)
      }
    },
    [],
  )

  // Extrai e aplica a cor predominante da logo salva ou de uma imagem base64/url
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
        applyLogoDominantColor,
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
