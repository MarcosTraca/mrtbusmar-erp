import React, { useEffect, useState, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { rasterizeLabelBatch } from '@/lib/labelRasterizer'
import type { LabelCalibrationData } from '@/services/labelCalibration'

/**
 * Folha de impressão térmica das etiquetas (v0.0.679).
 *
 * IMPRESSÃO DIRETA NA IMPRESSORA DE ETIQUETAS — SEM CAMINHO DE PDF:
 * 1. Rasteriza TODAS as etiquetas em dataURLs (aguardando document.fonts.ready).
 * 2. Só monta a folha (.label-print-root) quando TODAS as imagens existem.
 * 3. Só dispara window.print() quando o pai pediu (printRequestSeq) E cada <img>
 *    disparou onload/onerror — nada de setTimeout cego imprimindo a página.
 * 4. A folha vai em createPortal(document.body): fora do #root, o @media print
 *    oculta TODO o sistema e mostra apenas as imagens das etiquetas, no tamanho
 *    físico exato (100 x 50 mm), page por etiqueta.
 * 5. Durante a sessão de impressão injeta @page { size: 100mm 50mm; margin: 0 }
 *    para o navegador já abrir no papel térmico correto (removido ao terminar).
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
  /** Disparo manual: incrementar este número pede a impressão direta (window.print) */
  printRequestSeq?: number
  /** Chamado após a caixa de impressão fechar (impresso ou cancelado) */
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
  const [printRequested, setPrintRequested] = useState(false)
  const [printSession, setPrintSession] = useState(false)
  const seqRef = useRef(0)

  const doRasterize = useCallback(async () => {
    const mySeq = ++seqRef.current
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

  // Pedido de impressão direta vindo do pai (botão "Imprimir")
  useEffect(() => {
    if (!printRequestSeq) return
    setPrintRequested(true)
  }, [printRequestSeq])

  // Só imprime quando as imagens da etiqueta estão prontas E carregadas no DOM
  useEffect(() => {
    if (!printRequested) return
    if (!ready || imageUrls.length === 0 || imagesLoaded < imageUrls.length) return
    setPrintRequested(false)
    setPrintSession(true)
    const t = setTimeout(() => {
      window.print()
    }, 150)
    return () => clearTimeout(t)
  }, [printRequested, ready, imagesLoaded, imageUrls.length])

  // Sessão de impressão: @page térmico + reset no afterprint
  useEffect(() => {
    if (!printSession) return
    const w = Number(config?.width_mm) || 100
    const h = Number(config?.height_mm) || 50
    const style = document.createElement('style')
    style.setAttribute('data-label-print-page', 'true')
    style.textContent = `@media print { @page { size: ${w}mm ${h}mm; margin: 0; } }`
    document.head.appendChild(style)

    const handleAfterPrint = () => {
      setPrintSession(false)
      onAfterPrint?.()
    }
    window.addEventListener('afterprint', handleAfterPrint)
    return () => {
      style.remove()
      window.removeEventListener('afterprint', handleAfterPrint)
    }
  }, [printSession, config?.width_mm, config?.height_mm, onAfterPrint])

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
          style={{ width: `${wMm}mm`, height: `${hMm}mm` }}
          onLoad={() => setImagesLoaded((n) => n + 1)}
          onError={() => setImagesLoaded((n) => n + 1)}
        />
      ))}
    </div>,
    document.body,
  )
}
