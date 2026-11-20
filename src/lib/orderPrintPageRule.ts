/**
 * [0.0.865] @page dinâmico da impressão da OS — cabeçalho de continuação nas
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
 * `@page :first` zera @top-left/@top-right: a folha 1 usa o cabeçalho completo
 * (logo + MRT BUSMAR + dados do cliente) já renderizado no fluxo.
 *
 * O estilo fica montado durante a sessão de impressão (install → window.print
 * → uninstall 1s após o finally do disparo). Sem logo cadastrada no
 * company_profile, @top-left sai com o texto "MRT BUSMAR".
 */

import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'

const STYLE_ID = 'mrt-os-print-page-rule'

export async function installOrderPrintPageRule(opts: { orderLabel: string }) {
  uninstallOrderPrintPageRule()

  // Logo do cabeçalho de continuação: company_profile (cache interno — a
  // mesma fonte do impresso da folha 1). Sem logo cadastrada, texto.
  let logoUrl: string | undefined
  try {
    const profile = await getCompanyProfile()
    logoUrl = getCompanyLogoUrl(profile) || undefined
  } catch {
    logoUrl = undefined
  }

  const logoCss = logoUrl
    ? `content: url('${logoUrl}');`
    : `content: 'MRT BUSMAR';
       font-family: 'Montserrat', 'Segoe UI', Arial, sans-serif;
       font-style: italic;
       font-weight: 700;`

  const label = (opts.orderLabel || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")

  const style = document.createElement('style')
  style.id = STYLE_ID
  style.setAttribute('data-os-print-page-rule', 'true')
  style.textContent = `
@media print {
  @page {
    @top-left {
      ${logoCss}
      vertical-align: bottom;
    }
    @top-right {
      content: 'Ordem de Serviço ${label} — PÁG. ' counter(page);
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 8pt;
      font-weight: 700;
      color: #2070A0;
      vertical-align: bottom;
    }
  }
  /* Folha 1: cabeçalho completo já sai do fluxo — sem continuação */
  @page :first {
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
