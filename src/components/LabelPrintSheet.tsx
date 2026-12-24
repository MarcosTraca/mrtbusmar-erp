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
 * 0.0.702 — FOLHA = ETIQUETA COMO DESENHADA: a folha térmica usa as MESMAS
 * dimensões da etiqueta configurada (sheetW = width_mm, sheetH = height_mm) e
 * a imagem sai do rasterizador SEM giro (rotate90: false). Com a etiqueta
 * 100×50, o @page sai paisagem "100mm 50mm" e a prévia da caixa de impressão
 * do Chrome abre DEITADA, preenchendo a folha — igual à tela. A Orientação
 * H/V não troca mais as dimensões da folha nem gira a imagem (resolveRotate90
 * aposentada: sempre false).
 *
 * 0.0.1424 — A PÁGINA PEDIDA AO DRIVER É A ETIQUETA, NUNCA A4 NEM O PAPEL DO
 * DRIVER: o relato (print da caixa de impressão do Edge) mostrava a etiqueta
 * desenhada num canto de uma folha ~101×150mm "USER" e o driver da Elgin
 * girava/encolhia a folha inteira para caber no térmico ("início cortado,
 * texto menor, girado 90°"). A regra @page da etiqueta é injetada DUAS VEZES
 * (fora e dentro de @media print) para a ÚLTIMA regra @page do documento ser
 * sempre a da etiqueta — o @page A4 global do main.css NUNCA vence. A
 * geometria do body também é fixada na etiqueta (main.css) e o <img> é
 * dimensionado em mm exatos com object-fit: fill — nada escala, nada gira,
 * nada corta.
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

/** 0.0.702 — APOSENTADA: a rotação 90° da imagem impressa não existe mais; a
 *  folha térmica segue a etiqueta COMO DESENHADA (100×50 deitado). Mantida
 *  apenas por compatibilidade de imports (nunca quebrar o tsc) — SEMPRE false.
 *  Ignora qualquer config.orientation: nada gira a imagem nem troca a folha. */
export function resolveRotate90(
  _config?: { orientation?: string; [key: string]: any } | null,
): boolean {
  return false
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

  // 0.0.702 — a folha SEMPRE acompanha a etiqueta como desenhada:
  // sheetW = width_mm, sheetH = height_mm (100×50 deitado para a 2×4").
  // Nenhuma orientação/giro troca mais as dimensões da página.
  const wMm = Number(config?.width_mm) || 100
  const hMm = Number(config?.height_mm) || 50
  const sheetW = wMm
  const sheetH = hMm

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
        // 0.0.702: a imagem impressa NUNCA gira — sai como desenhada na tela
        rotate90: false,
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
  useEffect(() => {
    if (!printRequested) return
    const pageW = sheetW
    const pageH = sheetH
    const style = document.createElement('style')
    style.setAttribute('data-label-print-page', 'true')
    // 0.0.1424 — A PÁGINA DE IMPRESSÃO É A ETIQUETA, NUNCA A4 NEM O PAPEL DO
    // DRIVER (Elgin L42 Pro Full, papel "USER" ~101×150mm): o relato mostrava a
    // etiqueta desenhada num canto de uma folha grande e o driver girava/
    // encolhia a folha inteira para caber no térmico ("início cortado, texto
    // menor, girado 90°"). A regra @page da etiqueta é injetada DUAS VEZES
    // (fora e dentro de @media print) para garantir que a ÚLTIMA regra @page
    // do documento seja sempre a da etiqueta — o @page A4 global do main.css
    // NUNCA vence. margin 0 + print-color-adjust: exact = sem margem morta e
    // sem o driver descartar o logo/preenchimento da imagem.
    style.textContent = [
      `@page { size: ${pageW}mm ${pageH}mm; margin: 0 !important; }`,
      `@media print { @page { size: ${pageW}mm ${pageH}mm; margin: 0 !important; } .label-print-root, .label-print-root img { display: block; box-sizing: border-box; max-width: none !important; max-height: none !important; min-width: ${pageW}mm !important; min-height: ${pageH}mm !important; width: ${pageW}mm !important; height: ${pageH}mm !important; object-fit: fill !important; image-rendering: auto !important; zoom: 1 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }`,
    ].join('\n')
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
  }, [printRequested, sheetW, sheetH])

  if (!ready || imageUrls.length === 0) {
    return null
  }

  // 0.0.702 — FOLHA TÉRMICA = ETIQUETA COMO DESENHADA: o <img> NÃO aplica
  // rotação CSS nem giro de rasterizador; é renderizado nas dimensões da
  // FOLHA — as MESMAS da etiqueta (paisagem 100×50 mm para a 2×4"), uma
  // página por etiqueta (page-break após cada uma) — em resolução máxima
  // (max-width/height none; NUNCA object-fit: cover, que reescala/corta).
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
