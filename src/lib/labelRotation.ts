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
 * 0.0.701 — SEM TOGGLE DEDICADO: a rotação é comandada SÓ pela Orientação de
 * Impressão (Horizontal = rotação ligada, Vertical = desligada). Quem resolve
 * isso é o LabelPrintSheet (resolveRotate90(config.orientation)); não há mais
 * chave em localStorage (`mrt_label_rotate90` foi aposentada junto com o botão
 * "Rotação 90°"). A pré-visualização da TELA NUNCA muda: o rasterizador gira
 * apenas a imagem que vai para o papel.
 */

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
