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
 * 0.0.702 — a rotação foi aposentada em favor da @page deitada 100×50 mm.
 *
 * 0.0.1426 — ROTAÇÃO DE VOLTA, AGORA COMO FERRAMENTA DO CAMINHO DE IMPRESSÃO:
 * com a @page deitada o driver da Elgin L42 Pro Full girava o conteúdo 90° no
 * papel ("tamanho certo mas imprimi na vertical"). A página volta a sair em
 * RETRATO (50 largura × 100 altura, dimensões trocadas no LabelPrintSheet) e
 * esta rotação entrega a imagem JÁ na orientação que o driver espera — ele não
 * tem mais nada para girar. SENTIDO ESCOLHIDO: ANTI-HORÁRIO — o topo da
 * etiqueta (paisagem) fica na ESQUERDA da folha retrato, então o texto lê-se
 * da esquerda para a direita quando a etiqueta 100×50 estiver colada na
 * horizontal (como uma etiqueta comum). A pré-visualização da TELA nunca
 * passa por aqui.
 *
 * 0.0.1427 — tentativa de conteúdo RETO com folha paisagem 100×50: o Chrome
 * espremia a folha de 100 mm de largura dentro do papel "2 x 4" EM PÉ da
 * mídia real (50×100 mm) — escrita pequena e cortada na borda direita.
 *
 * 0.0.1428 — ROTAÇÃO DE VOLTA COM A FOLHA EM RETRATO 2×4: a mídia real da L42
 * Pro Full é 2×4 em pé (50 mm × 100 mm). O LabelPrintSheet emite a folha em
 * retrato com as dimensões trocadas e o rasterizador entrega a imagem JÁ
 * girada 90° — o desenho deitado 100×50 preenche a folha em pé e o driver
 * não tem NADA para girar. O texto sai de pé na etiqueta de 50 mm de largura
 * (consequência aceita pelo usuário). Nenhum caminho de preview da tela passa
 * por aqui.
 *
 * 0.0.1432 — SENTIDO DO GIRO INVERTIDO para HORÁRIO: com o anti-horário o
 * papel saía com o texto DE CABEÇA PARA BAIXO (girado 180° em relação ao
 * esperado — relato com foto do papel na L42 Pro Full). No horário o topo da
 * etiqueta (paisagem) fica na DIREITA da folha retrato e o papel sai legível
 * sem virar a etiqueta. A margem de segurança assimétrica acompanhou: quem
 * vira o topo do papel agora é a borda ESQUERDA do desenho (LabelPrintSheet
 * passa 6 mm nela). Nenhum caminho de preview da tela usa esta função.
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
  // 0.0.1432 — Sentido HORÁRIO: com o anti-horário o papel saía com o texto
  // DE CABEÇA PARA BAIXO (relato com foto do papel na L42 Pro Full). No
  // horário, o topo da etiqueta (paisagem) fica na DIREITA da folha retrato
  // e o texto sai de pé/legível direto no papel.
  ctx.translate(out.width, 0)
  ctx.rotate(Math.PI / 2)
  ctx.drawImage(source, 0, 0)
  return out
}
