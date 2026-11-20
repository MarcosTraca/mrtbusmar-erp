/**
 * [0.0.866] @page dinâmico da impressão da OS — cabeçalho de continuação nas
 * páginas 2+ via PAGE MARGIN BOXES (Chrome 131+; mesmas @page já usadas pelo
 * app: A4 global em main.css e térmica injetada pelo LabelPrintSheet).
 *
 * Por que margin boxes e não elementos no fluxo: um elemento no fluxo não
 * consegue se saber "no topo de uma folha" — qualquer mecanismo de âncora
 * com break-before: page cria folhas fantasma quando as âncoras ficam
 * consecutivas (a regressão das 8 folhas em branco da 0.0.857). A margin box
 * @top-left é desenhada PELO navegador na margem de cada folha 2+ — não
 * existe folha em branco possível, e counter(page) é o número real.
 *
 * `@page :first` zera @top-left/@top-right e mantém a margem original
 * (8mm topo): a folha 1 usa o cabeçalho completo (logo + MRT BUSMAR + dados do
 * cliente) já renderizado no fluxo — a área útil de 279mm do fill-layout
 * (0.0.866, main.css) NÃO muda.
 *
 * [0.0.866] LOGO "CORTE E DOBRA" DIMENSIONADO: um `content: url()` usa o
 * tamanho INTRÍNSECO da imagem — logo grande estourava a margem e invadia o
 * conteúdo. Proteções:
 *  1. a URL da logo sai com `&thumb=160x54` (resize server-side PocketBase —
 *     intrínseco ≤ 160×54px ≈ 42×14mm);
 *  2. `@page` ganha margem superior de 16mm nas folhas 2+ (a :first mantém
 *     8mm) + max-height 14mm / max-width 42mm na margin box.
 *
 * O estilo fica montado durante a sessão de impressão (install → window.print
 * → uninstall 1s após o finally do disparo). Sem logo cadastrada no
 * company_profile, @top-left sai com o texto "MRT BUSMAR".
 */

import pb from '@/lib/pocketbase/client'
import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'

const STYLE_ID = 'mrt-os-print-page-rule'

export async function installOrderPrintPageRule(opts: { orderLabel: string }) {
  uninstallOrderPrintPageRule()

  // Logo do cabeçalho de continuação: company_profile (cache interno — a
  // mesma fonte do impresso da folha 1). Sem logo cadastrada, texto.
  let logoUrl: string | undefined
  let companyProfile: unknown
  try {
    const profile = await getCompanyProfile()
    companyProfile = profile
    logoUrl = getCompanyLogoUrl(profile) || undefined
  } catch {
    logoUrl = undefined
  }

  // [0.0.866] Logo em tamanho controlado: thumb 160x54 server-side (PocketBase,
  // mesma API usada pelo CompanyLogoImage) — intrínseco ≤ 160×54px ≈ 42×14mm.
  let logoCss = `content: 'MRT BUSMAR';
       font-family: 'Montserrat', 'Segoe UI', Arial, sans-serif;
       font-style: italic;
       font-weight: 700;`
  if (logoUrl && companyProfile) {
    try {
      const thumbUrl = pb.files.getURL(companyProfile as any, (companyProfile as any).logo, {
        thumb: '160x54',
      })
      if (thumbUrl) logoUrl = thumbUrl
    } catch {
      /* sem thumb — o max-height/max-width da margin box limita o desenho */
    }
    logoCss = `content: url('${logoUrl}');
       max-height: 14mm;
       max-width: 42mm;`
  }

  // [0.0.877] "OS nº X" à direita (mesmo formato da folha 1) — ex. "OS nº 5/26"
  const orderLabel = (opts.orderLabel || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  const label = orderLabel
    ? `OS nº ${orderLabel
        .replace(/^OS\s*n[ºo°]\s*/i, '')
        .replace(/^OS-?/i, '')
        .trim()}`
    : ''

  const style = document.createElement('style')
  style.id = STYLE_ID
  style.setAttribute('data-os-print-page-rule', 'true')
  style.textContent = `
@media print {
  @page {
    margin-top: 16mm;
    @top-left {
      ${logoCss}
      vertical-align: bottom;
    }
    @top-right {
      content: '${label ? label + ' — ' : ''}PÁG. ' counter(page);
      /* [0.0.877] formato igual ao da folha 1: "OS nº X — PÁG. N" à direita */
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 8pt;
      font-weight: 700;
      color: #2070A0;
      vertical-align: bottom;
    }
  }
  /* Folha 1: cabeçalho completo já sai do fluxo — sem continuação e sem a
     margem extra (área útil de 279mm do fill-layout preservada) */
  @page :first {
    margin-top: 8mm;
    @top-left { content: none; }
    @top-right { content: none; }
  }
}
`
  document.head.appendChild(style)
}

export function uninstallOrderPrintPageRule() {
  document.getElementById(STYLE_ID)?.remove()
  // Remoção por atributo (id antigo ou duplicado de sessões anteriores)
  document.querySelectorAll('style[data-os-print-page-rule]').forEach((el) => el.remove())
}
