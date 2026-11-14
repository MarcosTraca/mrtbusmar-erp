import React, { useEffect, useMemo, useRef, useState } from 'react'
import { rasterizeLabelToCanvas, ensureLabelFontsReady } from '@/lib/labelRasterizer'
import type { LabelCalibrationData } from '@/services/labelCalibration'

/**
 * Miniatura fiel da etiqueta (v0.0.677).
 *
 * Renderiza a etiqueta pelo MESMO caminho da impressão térmica
 * (rasterizeLabelToCanvas — canvas 800×400 dots, 100×50mm, com auto-fit de
 * fonte que reduz o texto até caber inteiro no balão, sem cortar nomes),
 * garantindo paridade 1:1: o que aparece aqui é exatamente o que sai no papel.
 *
 * A imagem é escalada para caber no espaço disponível (max-w / max-h), mantendo
 * a proporção real 100×50mm da etiqueta impressa.
 */
export interface LabelPreviewCanvasProps {
  elements: any[]
  variables: Record<string, string>
  config: { width_mm: number; height_mm: number; [key: string]: any }
  calibration?: LabelCalibrationData | null
  /** Altura máxima em px para a miniatura (a largura acompanha a proporção) */
  maxHeightPx?: number
  /** URL da logo do cadastro da empresa (company_profile) — fallback da folha */
  companyLogoUrl?: string | null
}

export const LabelPreviewCanvas: React.FC<LabelPreviewCanvasProps> = ({
  elements,
  variables,
  config,
  calibration,
  maxHeightPx = 190,
  companyLogoUrl,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('')
  const [ready, setReady] = useState<boolean>(false)
  const seqRef = useRef(0)

  const widthMm = Number(config?.width_mm) || 100
  const heightMm = Number(config?.height_mm) || 50

  // Mesma proporção da etiqueta impressa (100×50mm = 2:1)
  const aspect = widthMm / heightMm
  const displayHeight = maxHeightPx
  const displayWidth = displayHeight * aspect

  const varsKey = useMemo(() => JSON.stringify(variables || {}), [variables])
  const elsKey = useMemo(() => JSON.stringify(elements || []), [elements])

  useEffect(() => {
    let cancelled = false
    const mySeq = ++seqRef.current

    const render = async () => {
      try {
        await ensureLabelFontsReady()
        if (cancelled || seqRef.current !== mySeq) return
        const canvas = await rasterizeLabelToCanvas(elements, variables, config, {
          isPreview: false, // idêntico à impressão (mesmo modo da folha)
          calibration: calibration || undefined,
          skipCalibration: true, // calibração é correção da impressora, não do layout
          // v0.0.692: logo da empresa também no preview (mesmo fallback da folha)
          companyLogoUrl: companyLogoUrl || undefined,
        })
        if (cancelled || seqRef.current !== mySeq) return
        if (!canvas.width || !canvas.height) return
        setDataUrl(canvas.toDataURL('image/png'))
        setReady(true)
      } catch (err) {
        console.warn('Erro ao rasterizar miniatura da etiqueta:', err)
        if (!cancelled && seqRef.current === mySeq) setReady(false)
      }
    }

    render()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elsKey, varsKey, calibration, maxHeightPx, widthMm, heightMm, companyLogoUrl])

  return (
    <div
      className="min-w-0"
      style={{
        width: `${displayWidth}px`,
        height: `${displayHeight}px`,
        maxWidth: '100%',
        maxHeight: maxHeightPx ? '100%' : undefined,
        position: 'relative',
      }}
    >
      {ready && dataUrl ? (
        <img
          src={dataUrl}
          alt="Miniatura da etiqueta"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            objectPosition: 'center',
            display: 'block',
            imageRendering: 'auto',
            boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
            outline: '1px solid #5B8C51',
            borderRadius: '6px',
            background: '#ffffff',
          }}
        />
      ) : (
        <div
          className="flex items-center justify-center text-[11px] text-[#6E7A68]"
          style={{
            width: '100%',
            height: '100%',
            background: '#ffffff',
            outline: '1px solid #5B8C51',
            borderRadius: '6px',
          }}
        >
          Gerando miniatura…
        </div>
      )}
    </div>
  )
}
