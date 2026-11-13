/**
 * Rotação 90° no caminho de impressão térmica (0.0.690) — Elgin L42 Pro.
 *
 * PROBLEMA: o driver da L42 Pro recebe o papel de 100×50 mm como rolo vertical
 * (50 mm de largura útil no feed) e o diálogo do navegador já vai em
 * paisagem/papel 4×2 — mas o conteúdo sai ROTACIONADO 90° no papel, e mudar
 * para retrato no diálogo não corrige. Depender da orientação do driver não
 * funciona nessa impressora.
 *
 * SOLUÇÃO DECIDIDA: rotacionar o CONTEÚDO na própria imagem/folha. A etiqueta
 * é desenhada em paisagem 100×50 (canvas 800×400, intocado), e a folha térmica
 * recebe a imagem girada 90° — no papel ela ocupa 50 mm de largura × 100 mm de
 * altura (retrato, 50×100 mm). Ao sair da Elgin, o usuário gira a etiqueta e
 * lê correto.
 *
 * - A pré-visualização da TELA NÃO MUDA (continua 100×50 paisagem).
 * - Desligável para teste: botão "Rotação 90°" no modal, persistido em
 *   localStorage (`mrt_label_rotate90`).
 */

const ROTATE_STORAGE_KEY = 'mrt_label_rotate90'

/** Padrão: rotação ligada (comportamento correto para a Elgin L42 Pro). */
export function getLabelRotate90Enabled(): boolean {
  try {
    const raw = localStorage.getItem(ROTATE_STORAGE_KEY)
    if (raw === null) return true
    return raw === '1'
  } catch {
    return true
  }
}

export function setLabelRotate90Enabled(enabled: boolean): void {
  try {
    localStorage.setItem(ROTATE_STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    /* modo privado: fica só em memória */
  }
}

// ---------------------------------------------------------------------------
// Canvas 2D (LabelPrintSheet): gira a imagem 90° e troca as dimensões
// ---------------------------------------------------------------------------
export function rotateCanvas90(source: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = source.height
  out.height = source.width
  const ctx = out.getContext('2d')
  if (!ctx) return source
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, out.width, out.height)
  // Sentido horário: topo da etiqueta (paisagem) fica na DIREITA da folha
  // em retrato — conteúdo legível girando a etiqueta no sentido anti-horário.
  ctx.translate(out.width, 0)
  ctx.rotate(Math.PI / 2)
  ctx.drawImage(source, 0, 0)
  return out
}

// ---------------------------------------------------------------------------
// <img> HTML (página 4×2 do driver): gira via CSS sem mudar o layout da grade
// ---------------------------------------------------------------------------
export const CSS_ROTATE90_IMG: React.CSSProperties = {
  objectFit: 'cover',
  transform: 'rotate(90deg)',
  width: '75mm',
  height: '50mm',
}
