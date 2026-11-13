import React, { useEffect, useState, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { rasterizeLabelBatch } from '@/lib/labelRasterizer'
import type { LabelCalibrationData } from '@/services/labelCalibration'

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
  useEffect(() => {
    if (!printRequested) return
    const w = Number(config?.width_mm) || 100
    const h = Number(config?.height_mm) || 50
    const style = document.createElement('style')
    style.setAttribute('data-label-print-page', 'true')
    style.textContent = `@media print { @page { size: ${w}mm ${h}mm; margin: 0; } .label-print-root, .label-print-root img { display: block; box-sizing: border-box; max-width: none !important; max-height: none !important; min-width: ${w}mm !important; min-height: ${h}mm !important; width: ${w}mm !important; height: ${h}mm !important; transform: none !important; zoom: 1 !important; } }`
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
  }, [printRequested, config?.width_mm, config?.height_mm])

  if (!ready || imageUrls.length === 0) {
    return null
  }

  const wMm = Number(config?.width_mm) || 100
  const hMm = Number(config?.height_mm) || 50

  return createPortal(
    <div className="label-print-root" aria-hidden="true">
      {imageUrls.map((url, i) => (
        <img
          key={i}
          src={url}
          alt={`Etiqueta ${i + 1}`}
          style={{
            width: `${wMm}mm`,
            height: `${hMm}mm`,
            maxWidth: 'none',
            maxHeight: 'none',
            display: 'block',
          }}
          onLoad={() => setImagesLoaded((n) => n + 1)}
          onError={() => setImagesLoaded((n) => n + 1)}
        />
      ))}
    </div>,
    document.body,
  )
}
