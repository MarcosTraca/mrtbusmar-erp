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
 * 0.0.1428 — VOLTA AO RETRATO 2×4 COM PRÉ-GIRO (evidência decisiva do usuário:
 * a mídia real da L42 Pro Full é "2 x 4" EM PÉ — 50 mm de largura × 100 mm de
 * altura — e ao receber a @page paisagem 100×50 da 0.0.1427 o Chrome espremia/
 * rotacionava a folha de 100 mm de largura dentro do papel de 50 mm: escrita
 * pequena e cortada na borda direita). Agora:
 * 1. a folha sai EM RETRATO com as dimensões da MÍDIA TROCADAS (@page
 *    "50mm 100mm") — casa 1:1 com o papel "2 x 4" selecionado no diálogo;
 * 2. o rasterizador entrega a imagem JÁ girada 90° HORÁRIO (rotate90:
 *    true) — o desenho deitado 100×50 preenche a folha em pé 50×100 e o
 *    driver não tem NADA para girar.
 *
 * 0.0.1432 — SENTIDO DO GIRO INVERTIDO para HORÁRIO: com o anti-horário o
 * PAPEL saía com o texto DE CABEÇA PARA BAIXO (relato com foto na L42 Pro
 * Full). No horário o papel sai legível sem virar a etiqueta. E o
 * PREENCHIMENTO: a imagem do rasterizador tem as dimensões EXATAS da folha
 * (50×100 mm em 300 DPI, mesmo canvas girado) e o <img> é fixado em mm exatos
 * com object-fit: fill + min/width/height !important na sessão de impressão —
 * nada sobra de escala: o desenho (menos a margem de segurança) OCUPA a folha
 * inteira. O "pequena" do relato era o sentido errado do giro (o driver
 * encolhia/girava o conteúdo desalinhado), não falta de escala no app;
 * 3. a margem de segurança continua aplicada no rasterizador ANTES do giro —
 *    ASSIMÉTRICA: 3 mm por borda e 6 mm na borda ESQUERDA do desenho, que com
 *    o giro horário vira o TOPO da folha em pé — é exatamente ali que o papel
 *    cortava as linhas ("MRT BUSMAR IN", "DATA: 23/12/20:"): a folga extra
 *    garante o início de cada linha inteiro.
 * Selecionar "4 x 2" no diálogo é seleção errada de mídia: a página ENVIADA
 * continua sendo a retrato 2×4 desta folha (o que o driver fizer com ela é
 * dele — não há dupla rotação gerada pelo app).
 *
 * 0.0.702 → 0.0.1427 — histórico: folha = etiqueta como desenhada (paisagem
 * 100×50, conteúdo reto) — revertda pela 0.0.1428 pela evidência da mídia.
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
 * 0.0.1426 — PÁGINA EM RETRATO COM CONTEÚDO GIRADO (Elgin L42 Pro Full):
 * com a @page deitada 100×50 o driver térmico girava o conteúdo 90° no papel
 * ("se eu definir o tamanho do papel na impressão 4x2 o tamanho aumenta mas
 * imprimi na vertical"). Solução consagrada para térmicas: EMITIR A PÁGINA
 * EM RETRATO (width/height do modelo TROCADAS na @page — 50×100 mm) e entregar
 * a imagem JÁ girada 90° (rotate90 do rasterizador) — o driver recebe o
 * conteúdo na orientação que ele espera e não tem mais nada para girar. Na
 * etiqueta física de 100×50 colada, o texto fica DE PÉ correndo no sentido do
 * comprimento. A pré-visualização da TELA continua intocada (o giro só existe
 * dentro da sessão de impressão — rasterização do print + @page).
 *
 * 0.0.1432 — SENTIDO DO GIRO = HORÁRIO: o anti-horário da 0.0.1428–0.0.1431
 * saía de CABEÇA PARA BAIXO no papel (180° de diferença — relato com foto).
 * A folha continua a mesma (retrato 2×4, imagem fixada em mm exatos com
 * object-fit: fill — preenche a folha inteira).
 *
 * 0.0.1427 — MARGEM DE SEGURANÇA (relato com fotos da L42 Pro Full): as
 * linhas cortavam na borda direita ("MRT BUSMAR IP", "MACLEIXO SOLUC"): a
 * área imprimível da L42 é MENOR que a etiqueta física (~2–3 mm por borda).
 * O rasterizador (options.safeMarginMm) encolhe o desenho para dentro da
 * área imprimível com margem de segurança nas 4 bordas — mantido na 0.0.1428
 * e na 0.0.1432 (agora com a folga extra na borda ESQUERDA do desenho, que
 * com o giro horário vira o topo do papel).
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

/**
 * 0.0.1427 — MARGEM DE SEGURANÇA da área imprimível (Elgin L42 Pro Full):
 * a área imprimível da L42 é MENOR que a etiqueta física — as linhas cortavam
 * ~2–3 mm na borda direita ("MRT BUSMAR IP" em vez de "... LTDA"). O
 * rasterizador encosta o desenho nas bordas lógicas da etiqueta; aqui ele
 * passa a encolher tudo 3 mm por borda para dentro (clamp garantido no
 * rasterizador), SEM depender da calibração (que está neutra e continua
 * aplicada por cima, para compensação real da impressora).
 */
const THERMAL_SAFE_MARGIN_MM = 3
/** 0.0.1432 — folga EXTRA na borda ESQUERDA do desenho: com o pré-giro 90°
 *  HORÁRIO (rotateCanvas90), essa borda (onde as linhas COMEÇAM — o "MRT" da
 *  logo e o início de cada linha) vira o TOPO da folha em pé — é exatamente
 *  onde o papel cortava ("MRT BUSMAR IN", "DATA: 23/12/20:"). 6 mm garantem
 *  a linha inteira. */
const THERMAL_SAFE_MARGIN_LEFT_MM = 6
const THERMAL_SAFE_MARGIN_RIGHT_MM = 3

/** 0.0.1428 — PRÉ-GIRO DE VOLTA: o rasterizador entrega a imagem girada 90°
 *  (rotate90: true) para preencher a folha retrato 2×4 (50×100 mm) — o driver
 *  não tem nada para girar. 0.0.1432 — sentido HORÁRIO (rotateCanvas90).
 *  Sempre true para o caminho de impressão térmica: ignora config.orientation
 *  (a seleção H/V do modal é só preferência persistida). Mantida por
 *  compatibilidade de imports. */
export function resolveRotate90(
  _config?: { orientation?: string; [key: string]: any } | null,
): boolean {
  return true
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
  // 0.0.1426 → 0.0.1427 — SESSÃO DE IMPRESSÃO: o pai pede impressão direta
  // (printRequestSeq) e o rasterizador devolve as imagens SEM GIRO (a dupla
  // rotação do driver da L42 deixava o texto de lado). A folha térmica tem as
  // MESMAS dimensões da etiqueta desenhada e o conteúdo sai RETO — quem gira,
  // se precisar, é só o driver.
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

  // 0.0.702 → 0.0.1428 — FOLHA EM RETRATO 2×4 (mídia real da L42 Pro Full): as
  // dimensões da etiqueta são TROCADAS — a folha tem a LARGURA = altura da
  // etiqueta e a ALTURA = largura da etiqueta (50×100 mm para um modelo
  // 100×50), casando 1:1 com o papel "2 x 4" do diálogo. O conteúdo vai JÁ
  // GIRADO 90° HORÁRIO pelo rasterizador (rotate90: true) — o desenho
  // deitado 100×50 preenche a folha em pé e o driver não tem nada para girar.
  // A margem de segurança do rasterizador protege a área imprimível.
  const sheetW = Number(config?.height_mm) || 50
  const sheetH = Number(config?.width_mm) || 100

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
        // 0.0.1428: conteúdo entregue JÁ GIRADO 90° — preenche a folha retrato
        // 2×4 (50×100 mm) e o driver não tem nada para girar.
        rotate90: true,
        // 0.0.1432: margem de segurança ASSIMÉTRICA — 3 mm por borda + 6 mm na
        // borda ESQUERDA do desenho, que com o pré-giro HORÁRIO vira o TOPO do
        // papel (onde as linhas cortavam). Aplicada SÓ na impressão.
        safeMarginMm: {
          left: THERMAL_SAFE_MARGIN_LEFT_MM,
          right: THERMAL_SAFE_MARGIN_RIGHT_MM,
          top: THERMAL_SAFE_MARGIN_MM,
          bottom: THERMAL_SAFE_MARGIN_MM,
        },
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

  // 0.0.1426 → 0.0.1427 — RE-RASTERIZA NO PEDIDO: o rasterizador roda só 1×
  // (montagem do pai/preview); um printRequestSeq novo re-rasteriza antes de
  // disparar o print (sem rotate90 — o giro do app foi aposentado).
  useEffect(() => {
    if (!printRequestSeq) return
    doRasterize()
    // doRasterize é estável para o mesmo config/calibração (memoizado no pai);
    // reage apenas ao pedido explícito.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    // 0.0.1428 — PÁGINA EM RETRATO 2×4 = MÍDIA REAL da L42 Pro Full: a @page
    // usa as dimensões JÁ TROCADAS da folha (50×100 mm para etiqueta 100×50)
    // e o conteúdo vai girado 90° HORÁRIO dentro dela (0.0.1432).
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
    // 0.0.1433 — FIM DO VAZAMENTO DE 1–2 mm PARA A SEGUNDA FOLHA ("2 folhas de
    // papel" no diálogo): a <img> solta com height EXATAMENTE igual à página +
    // page-break-after nela mesma faz o Chrome transbordar por arredondamento
    // de subpixel (~1 mm) — e ao transbordar ele aplica shrink-to-fit e
    // ENCOLHE a escrita (os dois defeitos do relato têm a mesma causa). Agora
    // cada etiqueta vive numa .label-print-page com as dimensões EXATAS da
    // folha em mm, overflow: hidden (nada passa da borda, nem 1 px) e a
    // QUEBRA DE PÁGINA na wrapper (nunca na img). html/body também travados
    // (overflow hidden, margem 0) para nenhum ancestral somar altura.
    style.textContent = [
      `@page { size: ${pageW}mm ${pageH}mm; margin: 0 !important; }`,
      `@media print { @page { size: ${pageW}mm ${pageH}mm; margin: 0 !important; } html, body { margin: 0 !important; padding: 0 !important; overflow: hidden !important; } .label-print-root { display: block !important; margin: 0 !important; padding: 0 !important; line-height: 0 !important; } .label-print-page { display: block !important; box-sizing: border-box !important; width: ${pageW}mm !important; height: ${pageH}mm !important; overflow: hidden !important; margin: 0 !important; padding: 0 !important; break-inside: avoid !important; page-break-after: always; break-after: page; } .label-print-page:last-child { page-break-after: auto; break-after: auto; } .label-print-page img { display: block !important; box-sizing: border-box !important; width: ${pageW}mm !important; height: ${pageH}mm !important; max-width: none !important; max-height: none !important; min-width: 0 !important; min-height: 0 !important; object-fit: fill !important; margin: 0 !important; padding: 0 !important; image-rendering: auto !important; zoom: 1 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }`,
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

  // 0.0.702 → 0.0.1428 — FOLHA TÉRMICA EM RETRATO 2×4: o <img> (imagem JÁ
  // girada 90° HORÁRIO pelo rasterizador) é renderizado no tamanho exato da
  // FOLHA (dimensões trocadas da etiqueta), uma página por etiqueta
  // (page-break após cada uma) — em resolução máxima (max-width/height none;
  // NUNCA object-fit: cover, que reescala/corta). O texto sai DE PÉ no papel
  // (0.0.1432 — legível, sem virar a etiqueta); a margem de segurança do
  // rasterizador mantém tudo dentro da área imprimível da L42.
  // A pré-visualização da TELA NÃO PASSA POR AQUI.
  // 0.0.1433 — cada etiqueta vive numa .label-print-page com as dimensões
  // EXATAS da folha (50×100 mm) e overflow: hidden — a quebra de página
  // acontece na WRAPPER (page-break-after), nunca na <img> solta, e NENHUM
  // elemento passa da borda (nem 1 px de arredondamento: fim do "2 folhas
  // de papel" no diálogo). A <img> preenche 100% da folha com object-fit:
  // fill (largura E altura fixadas em mm exatos) — o desenho da etiqueta
  // (menos a margem de segurança) OCUPA a folha inteira, sem escala que o
  // driver possa encolher. A pré-visualização da TELA NÃO PASSA POR AQUI.
  return createPortal(
    <div className="label-print-root" aria-hidden="true">
      {imageUrls.map((url, i) => (
        <div
          key={i}
          className="label-print-page"
          style={{
            width: `${sheetW}mm`,
            height: `${sheetH}mm`,
            overflow: 'hidden',
            boxSizing: 'border-box',
            margin: 0,
            padding: 0,
            display: 'block',
            breakInside: 'avoid',
          }}
        >
          <img
            src={url}
            alt={`Etiqueta ${i + 1}`}
            style={{
              // 0.0.1428 — FÍSICO EM MM (100% da FOLHA, largura E altura): a
              // imagem do rasterizador vem JÁ GIRADA 90° HORÁRIO (mesmas
              // proporções da folha retrato) e com a margem de segurança já
              // embutida. A imagem de ~300 DPI é reduzida pelo driver com
              // suavização — sem 'pixelated' e sem object-fit: cover (que
              // cortaria/reescalada). O CSS injetado durante a sessão de
              // impressão (efeito acima) fixa o MESMO tamanho com !important.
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
        </div>
      ))}
    </div>,
    document.body,
  )
}
