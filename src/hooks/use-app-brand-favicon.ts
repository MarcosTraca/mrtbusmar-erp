import { useEffect } from 'react'
import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'

const DEFAULT_FAVICON_SVG = '/favicon.svg'

/**
 * Atualiza dinamicamente as tags <link rel="icon"> no <head>
 */
export function updateFavicon(iconUrl: string, type?: string) {
  if (typeof document === 'undefined') return

  // Atualiza ou cria o link icon principal
  let link = document.querySelector<HTMLLinkElement>('link#app-favicon')
  if (!link) {
    link = document.querySelector<HTMLLinkElement>("link[rel~='icon']")
  }

  if (link) {
    link.href = iconUrl
    if (type) {
      link.type = type
    } else if (iconUrl.endsWith('.svg')) {
      link.type = 'image/svg+xml'
    } else if (iconUrl.endsWith('.png')) {
      link.type = 'image/png'
    } else if (iconUrl.endsWith('.jpg') || iconUrl.endsWith('.jpeg')) {
      link.type = 'image/jpeg'
    }
  } else {
    link = document.createElement('link')
    link.id = 'app-favicon'
    link.rel = 'icon'
    link.href = iconUrl
    if (type) link.type = type
    document.head.appendChild(link)
  }

  // Também atualiza apple-touch-icon se for aplicável
  const appleLink = document.querySelector<HTMLLinkElement>("link[rel='apple-touch-icon']")
  if (appleLink && iconUrl) {
    appleLink.href = iconUrl
  }
}

/**
 * Hook para garantir que a aba do navegador use o favicon e título corretos da MRT Busmar:
 * 1. Usa o monograma MB #2070A0 padrão imediatamente (/favicon.svg);
 * 2. Se houver logo cadastrada em company_profile, carrega e define como favicon;
 * 3. Se a logo falhar ao carregar ou for removida, mantém o monograma MB.
 */
export function useAppBrandFavicon() {
  useEffect(() => {
    let isMounted = true

    // Garante de imediato o monograma SVG no head
    updateFavicon(DEFAULT_FAVICON_SVG, 'image/svg+xml')

    getCompanyProfile()
      .then((profile) => {
        if (!isMounted) return
        const logoUrl = getCompanyLogoUrl(profile)
        if (logoUrl) {
          // Testa se a imagem da logo responde antes de injetar no favicon
          const testImg = new Image()
          testImg.onload = () => {
            if (isMounted) {
              updateFavicon(logoUrl)
            }
          }
          testImg.onerror = () => {
            // Em caso de falha de carregamento da logo, mantém o fallback MB seguro
            if (isMounted) {
              updateFavicon(DEFAULT_FAVICON_SVG, 'image/svg+xml')
            }
          }
          testImg.src = logoUrl
        }
      })
      .catch(() => {
        if (isMounted) {
          updateFavicon(DEFAULT_FAVICON_SVG, 'image/svg+xml')
        }
      })

    return () => {
      isMounted = false
    }
  }, [])
}
