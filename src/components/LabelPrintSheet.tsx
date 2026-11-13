import React, { useEffect, useState, useCallback, useRef } from 'react'
import { rasterizeLabelBatch } from '@/lib/labelRasterizer'
import type { LabelCalibrationData } from '@/services/labelCalibration'

/**
 * Folha de impressão térmica das etiquetas (v0.0.676).
 *
 * FLUXO À PROVA DE FOLHA EM BRANCO:
 * 1. Rasteriza TODAS as etiquetas em dataURLs (aguardando document.fonts.ready).
 * 2. Só monta os <img> quando TODAS as imagens existem (src não-vazio).
 * 3. Só dispara window.print() depois que cada <img> dispare onload/onerror
 *    (e após um respiro de 1 frame para o layout estabilizar).
 * 4. Comunica o estado ao pai via onRasterizing (para bloquear botão/desabilitar).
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
  onRasterizing?: (isRasterizing: boolean) => void
  /** Disparo manual: quando true, o componente aguarda imagens e chama window.print() sozinho */
  printRequestSeq?: number
  onAfterPrint?: () => void
}

export const LabelPrintSheet: React.FC<LabelPrintSheetProps> = ({
  config,
  elements,
  variables,
  variablesList,
  calibration,
  skipCalibration,
  onRasterizing,
  printRequestSeq,
  onAfterPrint,
}) => {
  const [imageUrls, setImageUrls] = useState<string[]>([])
  const [ready, setReady] = useState(false)
  const [imagesLoaded, setImagesLoaded] = useState(0)
  const seqRef = useRef(0)
  const printRequestedRef = useRef(false)

  const doRasterize = useCallback(async () => {
    const mySeq = ++seqRef.current
    printRequestedRef.current = false
    setImagesLoaded(0)
    onRasterizing?.(true)

    try {
      const varsList = variablesList && variablesList.length > 0 ? variablesList : [variables || {}]

      const urls = await rasterizeLabelBatch(elements, varsList, config, {
        isPreview: false,
        calibration: calibration || undefined,
        skipCalibration: !!skipCalibration,
      })

      if (seqRef.current !== mySeq) return
      setImageUrls(urls)
      setReady(urls.length > 0)
      onRasterizing?.(false)
    } catch (err) {
      console.error('Erro ao rasterizar etiquetas para impressão:', err)
      if (seqRef.current === mySeq) {
        setImageUrls([])
        setReady(false)
        onRasterizing?.(false)
      }
    }
  }, [elements, variables, variablesList, config, calibration, skipCalibration, onRasterizing])

  // Rasteriza sempre que os elementos/variáveis mudarem
  useEffect(() => {
    if (!elements || elements.length === 0) {
      setImageUrls([])
      setReady(false)
      onRasterizing?.(false)
      return
    }
    doRasterize()
  }, [doRasterize, elements])

  // Rasterização assíncrona — dispara o print assim que as imagens terminarem de carregar
  useEffect(() => {
    if (!ready || imagesLoaded < imageUrls.length || imageUrls.length === 0) return
    if (!printRequestSeq) return
    const t = setTimeout(() => {
      window.print()
      onAfterPrint?.()
    }, 150)
    return () => clearTimeout(t)
  }, [ready, imagesLoaded, imageUrls.length, printRequestSeq, onAfterPrint])

  if (!ready || imageUrls.length === 0) {
    return null
  }

  return (
    <div className="label-print-sheet" style={{ display: 'none' }}>
      {imageUrls.map((url, i) => (
        <img
          key={i}
          src={url}
          alt={`Etiqueta ${i + 1}`}
          onLoad={() => setImagesLoaded((n) => n + 1)}
          onError={() => setImagesLoaded((n) => n + 1)}
        />
      ))}
    </div>
  )
}
