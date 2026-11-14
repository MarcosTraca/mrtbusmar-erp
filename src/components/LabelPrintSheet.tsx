import React, { useEffect, useState, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { rasterizeLabelBatch } from '@/lib/labelRasterizer'
import type { LabelCalibrationData } from '@/services/labelCalibration'

/**
 * Folha de impressão térmica das etiquetas (v0.0.701).
 *
 * IMPRESSÃO DIRETA NA IMPRESSORA DE ETIQUETAS — SEM CAMINHO DE PDF:
 * 1. Rasteriza TODAS as etiquetas em dataURLs (aguardando document.fonts.ready).
 * 2. Só monta a folha (.label-print-root) quando TODAS as imagens existem.
 * 3. Dispara window.print() quando o pai pediu (printRequestSeq) após as imagens rasterizarem
 *    <img> carregarem — COM TIMEOUT DE SEGURANÇA (8s). A impressão NUNCA
 *    fica presa esperando.
 * 4. A folha vai em createPortal(document.body): fora do #root, o @media print
 *    oculta TODO o sistema e mostra apenas as imagens das etiquetas, no tamanho
 *    físico exato (100 x 50 mm), page por etiqueta.
 * 5. Enquanto há pedido de impressão ativo injeta @page { size: ...; margin: 0 }
 *    para o navegador abrir no papel térmico correto.
 *
 * 0.0.701 — SEM TOGGLE DE ROTAÇÃO DEDICADO: a rotação 90° do conteúdo é
 * comandada SÓ pela Orientação de Impressão em config (Horizontal = rotação
 * ligada — etiqueta deitada no papel 2×4", Vertical = sem rotação). O mesmo
 * valor orienta a FOLHA: Horizontal → @page paisagem com a página 100×50 mm
 * (etiqueta deitada, preenchendo a folha); Vertical → @page retrato 50×100 mm.
 *
 * v0.0.685 — CORREÇÃO DO TRAVAMENTO ("preparando a impressão" e nunca abre):
 * o efeito de disparo chamava setPrintRequested(false) ANTES do window.print().
 * Esse setState re-renderizava o componente e o cleanup do PRÓPRIO efeito
 * (clearTimeout) cancelava o timer de 150ms que dispararia o print — e como
 * printRequested já estava false, nada re-armava o disparo. A impressão nunca
 * acontecia. Agora: printRequested permanece true até o afterprint; o guard
 * firingRef impede disparo duplo; o reset só acontece no afterprint; os
 * callbacks do pai (onAfterPrint/onRasterizing) vivem em refs para nunca
 * re-armar timers por identidade instável de prop.
 */
export interface LabelPrintSheetProps {
  config: {
    width_mm: number
    height_mm: number
    copies?: number
    marginLeft_mm?: number
    marginTop_mm?: number
    [key: string]: any
  }
  elements: any[]
  variables?: Record<string, string>
  variablesList?: Record<string, string>[]
  calibration?: LabelCalibrationData | null
  skipCalibration?: boolean
  /** URL da logo do cadastro da empresa (company_profile) — fallback para elementos de imagem sem fonte */
  companyLogoUrl?: string | null
  onRasterizing?: (isRasterizing: boolean) => void
  /** Disparo manual: incrementar este número pede a impressão direta (window.print) */
  printRequestSeq?: number
  /** Chamado após a caixa de impressão fechar (impresso ou cancelado) */
  onAfterPrint?: () => void
}

/** Tempo máximo de espera pelo onload das imagens antes de imprimir assim mesmo */
const IMAGE_LOAD_TIMEOUT_MS = 8000
/** Se o afterprint não vier (bug/extensão/impressão silenciosa), libera o botão */
const AFTER_PRINT_FALLBACK_MS = 60000

/** Fonte ÚNICA da rotação: a Orientação de Impressão em config.orientation.
 *  Horizontal (landscape) = rotação 90° ligada — saída validada no papel 2×4".
 *  Vertical (portrait) = sem rotação (caminho direto). */
export function resolveRotate90(
  config?: { orientation?: string; [key: string]: any } | null,
): boolean {
  return config?.orientation !== 'portrait'
}

export const LabelPrintSheet: React.FC<LabelPrintSheetProps> = ({
  config,
  elements,
  variables,
  variablesList,
  calibration,
  skipCalibration,
  companyLogoUrl,
  onRasterizing,
  printRequestSeq,
  onAfterPrint,
}) => {
  const [imageUrls, setImageUrls] = useState<string[]>([])
  const [ready, setReady] = useState(false)
  const [imagesLoaded, setImagesLoaded] = useState(0)
  const [printRequested, setPrintRequested] = useState(false)
  const seqRef = useRef(0)
  const firingRef = useRef(false)
  // Callbacks do pai em refs: identidade instável (arrow inline) não pode
  // re-executar efeitos de disparo nem resetar timers de segurança.
  const afterPrintRef = useRef(onAfterPrint)
  const rasterizingRef = useRef(onRasterizing)
  useEffect(() => {
    afterPrintRef.current = onAfterPrint
  }, [onAfterPrint])
  useEffect(() => {
    rasterizingRef.current = onRasterizing
  }, [onRasterizing])

  // Rotação resolvida da ÚNICA fonte (config.orientation) — memos em string
  // para estabilidade das dependências dos efeitos.
  const rotate90 = resolveRotate90(config)
  const rotateKey = rotate90 ? '1' : '0'
  const wMm = Number(config?.width_mm) || 100
  const hMm = Number(config?.height_mm) || 50
  const sheetW = rotate90 ? hMm : wMm
  const sheetH = rotate90 ? wMm : hMm

  const doRasterize = useCallback(async () => {
    const mySeq = ++seqRef.current
    setImagesLoaded(0)
    rasterizingRef.current?.(true)

    try {
      const varsList = variablesList && variablesList.length > 0 ? variablesList : [variables || {}]

      const urls = await rasterizeLabelBatch(elements, varsList, config, {
        isPreview: false,
        calibration: calibration || undefined,
        skipCalibration: !!skipCalibration,
        companyLogoUrl: companyLogoUrl || undefined,
        // 0.0.701: rotação vem SÓ da orientação (Horizontal = 90° ligado)
        rotate90,
      })

      if (seqRef.current !== mySeq) return
      setImageUrls(urls)
      setReady(urls.length > 0)
      rasterizingRef.current?.(false)
    } catch (err) {
      console.error('Erro ao rasterizar etiquetas para impressão:', err)
      if (seqRef.current === mySeq) {
        setImageUrls([])
        setReady(false)
        rasterizingRef.current?.(false)
      }
    }
    // `variables` entra como JSON estável: identidade nova com mesmo conteúdo
    // não deve re-rasterizar (evita loop de rasterização durante o pedido).
  }, [
    elements,
    JSON.stringify(variables || {}),
    JSON.stringify(variablesList || []),
    config,
    calibration,
    skipCalibration,
    companyLogoUrl,
    rotateKey,
  ])

  // Rasteriza sempre que os elementos/variáveis mudarem
  useEffect(() => {
    if (!elements || elements.length === 0) {
      setImageUrls([])
      setReady(false)
      rasterizingRef.current?.(false)
      return
    }
    doRasterize()
  }, [doRasterize, elements])

  // Pedido de impressão direta vindo do pai (botão "Imprimir").
  // Novo pedido rearma o ciclo de disparo (firingRef volta a false).
  useEffect(() => {
    if (!printRequestSeq) return
    firingRef.current = false
    setPrintRequested(true)
  }, [printRequestSeq])

  // Disparo: quando as imagens estão prontas E carregadas no DOM, arma o
  // window.print() com um pequeno atraso (paint). printRequested permanece
  // true até o afterprint — NUNCA é resetado aqui (era a causa do travamento:
  // o setState cancelava o próprio timer via cleanup do efeito).
  useEffect(() => {
    if (!printRequested) return
    if (firingRef.current) return
    if (!ready || imageUrls.length === 0 || imagesLoaded < imageUrls.length) return

    const t = setTimeout(() => {
      if (firingRef.current) return
      firingRef.current = true
      try {
        window.print()
      } catch (err) {
        console.error('Erro ao disparar window.print():', err)
        setPrintRequested(false)
        firingRef.current = false
        afterPrintRef.current?.()
      }
    }, 150)
    return () => clearTimeout(t)
  }, [printRequested, ready, imagesLoaded, imageUrls.length])

  // Sessão de impressão (enquanto printRequested): @page térmico no papel.
  // Redes de segurança: 8s força o disparo com o que estiver montado (nunca
  // preso esperando imagem) e 60s libera o botão caso o afterprint não venha.
  // 0.0.701 — @page segue a ORIENTAÇÃO (fonte única da rotação):
  // • HORIZONTAL → folha PAISAGEM: @page "100mm 50mm" — a prévia do Chrome
  //   mostra a etiqueta DEITADA, preenchendo a folha 100×50 mm; a imagem JÁ VAI
  //   GIRADA 90° do rasterizador (sem CSS rotate).
  // • VERTICAL   → folha RETRATO: @page "50mm 100mm" (caminho direto, sem giro).
  // Sem downscale: a imagem é fixada no tamanho físico exato em mm, e a
  // resolução alta (~3.7×) apenas dá nitidez ao driver da térmica.
  useEffect(() => {
    if (!printRequested) return
    const pageW = sheetW
    const pageH = sheetH
    const style = document.createElement('style')
    style.setAttribute('data-label-print-page', 'true')
    style.textContent = `@media print { @page { size: ${pageW}mm ${pageH}mm; margin: 0; } .label-print-root, .label-print-root img { display: block; box-sizing: border-box; max-width: none !important; max-height: none !important; min-width: ${pageW}mm !important; min-height: ${pageH}mm !important; width: ${pageW}mm !important; height: ${pageH}mm !important; object-fit: fill !important; image-rendering: auto !important; zoom: 1 !important; } }`
    document.head.appendChild(style)

    const handleAfterPrint = () => {
      setPrintRequested(false)
      firingRef.current = false
      afterPrintRef.current?.()
    }
    window.addEventListener('afterprint', handleAfterPrint)

    const force = setTimeout(() => {
      if (!firingRef.current) {
        console.warn('LabelPrintSheet: timeout de segurança — disparando impressão mesmo assim')
        firingRef.current = true
        try {
          window.print()
        } catch (err) {
          console.error('Erro ao disparar window.print() (timeout):', err)
          handleAfterPrint()
        }
      }
    }, IMAGE_LOAD_TIMEOUT_MS)

    const release = setTimeout(handleAfterPrint, AFTER_PRINT_FALLBACK_MS)

    return () => {
      style.remove()
      clearTimeout(force)
      clearTimeout(release)
      window.removeEventListener('afterprint', handleAfterPrint)
    }
    // sheetW/sheetH derivam de config + orientação (rotateKey cobre a orientação)
  }, [printRequested, sheetW, sheetH, rotateKey])

  if (!ready || imageUrls.length === 0) {
    return null
  }

  // 0.0.701 — FOLHA TÉRMICA SEGUNDO A ORIENTAÇÃO (fonte única da rotação):
  // a imagem rasterizada já sai com o giro do rasterizador; o <img> NÃO aplica
  // rotação CSS: é renderizado nas dimensões da FOLHA — paisagem 100×50 mm
  // (Horizontal) ou retrato 50×100 mm (Vertical), uma página por etiqueta
  // (page-break após cada uma) — em resolução máxima (max-width/height none;
  // NUNCA object-fit: cover, que reescala/corta).
  // A pré-visualização da TELA NÃO PASSA POR AQUI.
  return createPortal(
    <div className="label-print-root" aria-hidden="true">
      {imageUrls.map((url, i) => (
        <img
          key={i}
          src={url}
          alt={`Etiqueta ${i + 1}`}
          style={{
            // Físico em mm (tamanho exato no papel). A imagem de ~300 DPI é
            // reduzida pelo driver com suavização — sem 'pixelated' e sem
            // object-fit: cover (que cortaria/reescalada os 100×50 mm).
            // O CSS injetado durante a sessão de impressão (efeito acima) fixa
            // o MESMO tamanho com !important — aqui é o valor base, igual, para
            // a prévia do layout antes do disparo.
            width: `${sheetW}mm`,
            height: `${sheetH}mm`,
            maxWidth: 'none',
            maxHeight: 'none',
            objectFit: 'fill',
            display: 'block',
            imageRendering: 'auto',
          }}
          onLoad={() => setImagesLoaded((n) => n + 1)}
          onError={() => setImagesLoaded((n) => n + 1)}
        />
      ))}
    </div>,
    document.body,
  )
}
