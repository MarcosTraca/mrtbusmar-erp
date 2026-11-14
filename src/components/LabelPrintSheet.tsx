import React, { useEffect, useState, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { rasterizeLabelBatch } from '@/lib/labelRasterizer'
import type { LabelCalibrationData } from '@/services/labelCalibration'
import { getLabelRotate90Enabled } from '@/lib/labelRotation'

/**
 * Folha de impressão térmica das etiquetas (v0.0.685).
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
 * 5. Enquanto há pedido de impressão ativo injeta @page { size: 100mm 50mm;
 *    margin: 0 } para o navegador abrir no papel térmico correto.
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
  /**
   * 0.0.690 — Rotação 90° do conteúdo na FOLHA térmica (Elgin L42 Pro).
   * `true`  = folha/retrato (50×100 mm) — o papel do driver é 2×4" vertical;
   * `false` = folha/paisagem (100×50 mm) — caminho antigo;
   * `undefined` = segue o padrão global (localStorage, default LIGADO).
   * A pré-visualização da tela NUNCA é afetada: o rasterizador gira apenas a
   * imagem que vai para o papel.
   */
  rotate90Override?: boolean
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

export const LabelPrintSheet: React.FC<LabelPrintSheetProps> = ({
  config,
  elements,
  variables,
  variablesList,
  calibration,
  skipCalibration,
  companyLogoUrl,
  rotate90Override,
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
        // 0.0.690: rotação na IMAGEM para a folha térmica (não afeta o preview)
        rotate90: rotate90Override ?? getLabelRotate90Enabled(),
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
    rotate90Override,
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
  // 0.0.700: o tamanho do <img> é fixado AQUI também (inline !important), pois
  // o main.css global não conhece a rotação — a geometria física (mm) vem
  // sempre deste componente, que é quem conhece rotate90/config.
  useEffect(() => {
    if (!printRequested) return
    // 0.0.690/0.0.697 — @page segue a FOLHA:
    // • ROTAÇÃO LIGADA  → folha RETRATO: @page "50mm 100mm" (paper 2×4" vertical
    //   do driver); a imagem JÁ VAI GIRADA 90° do rasterizador (sem CSS rotate).
    // • ROTAÇÃO DESLIGADA → folha PAISAGEM: @page "100mm 50mm" (caminho antigo).
    // Sem downscale: a imagem é fixada no tamanho físico exato em mm, e a
    // resolução alta (~3.7×) apenas dá nitidez ao driver da térmica.
    const rotate = rotate90Override ?? getLabelRotate90Enabled()
    const w = Number(config?.width_mm) || 100
    const h = Number(config?.height_mm) || 50
    const pageW = rotate ? h : w
    const pageH = rotate ? w : h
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
  }, [printRequested, config?.width_mm, config?.height_mm, rotate90Override])

  if (!ready || imageUrls.length === 0) {
    return null
  }

  // 0.0.690/0.0.697 — FOLHA TÉRMICA EM RETRATO (Elgin L42 Pro, papel 2×4" vertical):
  // a imagem rasterizada JÁ SAI GIRADA 90° DO RASTERIZADOR (rotateCanvas90 sobre o
  // canvas final, retrato 50×100 no papel). O <img> NÃO aplica rotação CSS: é
  // renderizado nas dimensões da FOLHA — 50 mm de largura × 100 mm de altura,
  // uma página por etiqueta (page-break após cada uma) — em resolução máxima
  // (max-width/height none; NUNCA object-fit: cover, que reescala/corta).
  // A pré-visualização da TELA NÃO PASSA POR AQUI (continua 100×50 paisagem).
  // Desligável para teste via rotate90Override=false (ou toggle no modal).
  const shouldRotate = rotate90Override ?? getLabelRotate90Enabled()
  const wMm = Number(config?.width_mm) || 100
  const hMm = Number(config?.height_mm) || 50
  const sheetW = shouldRotate ? hMm : wMm
  const sheetH = shouldRotate ? wMm : hMm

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
            // 0.0.700: o CSS injetado durante a sessão de impressão (efeito
            // acima) fixa o MESMO tamanho com !important — aqui é o valor
            // base, igual, para a prévia do layout antes do disparo.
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
