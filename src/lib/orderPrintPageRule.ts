/**
 * [0.0.892] @page dinâmico da impressão da OS — cabeçalho de continuação nas
 * páginas 2+ SEM tocar na folha 1.
 *
 * HISTÓRICO/REGRESSÃO 0.0.881: o cabeçalho de continuação saía de um elemento
 * `position: fixed` + tabela de espaçamento (<thead>) envolvendo o corpo da
 * OS. Provou-se no papel: o elemento fixed é pintado TAMBÉM na folha 1
 * (cabeçalho duplicado/sobreposto) e o <tr> gigante com break-inside: avoid
 * empurrava os itens inteiros para a folha 2 — além de estourar a folha
 * única da OS de 1 item (folha fantasma com o rodapé sozinho).
 *
 * [0.0.892] VOLTA À ABORDAGEM @page margin boxes (que NÃO desenha nada na
 * folha 1 — margem não é folha) com o problema real da 0.0.865 corrigido:
 * `content: url()` de imagem REMOTA não renderiza em @page (bug Chromium
 * 341947679). Aqui o logo é embutido como DATA URI (SVG desenhado com a
 * marca MB) — recurso inline dentro de @page renderiza de forma confiável.
 * A folha 1 continua abrindo com o cabeçalho completo do fluxo
 * (OrderPrintView); as folhas 2+ recebem logo + nome + contatos + OS nº +
 * PÁG. N desenhados PELO NAVEGADOR na margem superior, com counter(page).
 *
 * NADA é instalado no fluxo do documento (nem elemento fixed, nem <thead>,
 * nem break-before/after): a paginação natural do conteúdo — itens começam
 * na folha 1, quebra apenas ENTRE linhas, rodapé acompanha o conteúdo —
 * fica intacta.
 */

import { formatCompanyAddressForPrint } from '@/lib/osPrintHeaderShared'
import { getCompanyProfile } from '@/services/companyProfile'

const STYLE_ID = 'mrt-os-print-page-rule'

/** SVG da marca (logo de fallback MB) embutido — data URI renderiza em @page. */
function mbLogoDataUri(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120" viewBox="0 0 240 120"><rect width="240" height="120" fill="#ffffff"/><text x="120" y="78" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="700" font-size="64" fill="#2070A0" text-anchor="middle">MB</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export async function installOrderPrintPageRule(opts: { orderLabel: string }) {
  uninstallOrderPrintPageRule()

  // Dados do company_profile (mesma fonte da folha 1).
  let logoUri = mbLogoDataUri()
  let legalName = 'MRT BUSMAR'
  let contactLine = ''
  try {
    const profile = await getCompanyProfile()
    if (profile) {
      if (profile.legal_name?.trim()) legalName = profile.legal_name.trim().toUpperCase()
      const phone = profile.whatsapp?.trim() || profile.phone?.trim() || ''
      const email = profile.email?.trim() || ''
      const addr = formatCompanyAddressForPrint(profile)
      const parts = [
        addr ? `Endereço: ${addr}` : '',
        phone ? `WhatsApp: ${phone}` : '',
        email ? `E-mail: ${email}` : '',
      ].filter(Boolean)
      contactLine = parts.join('  ·  ')
    }
  } catch {
    /* fallback: logo MB + texto padrão */
  }

  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

  // [0.0.877] "OS nº X" à direita (mesmo formato da folha 1) — ex. "OS nº 5/26"
  const orderLabel = (opts.orderLabel || '').trim()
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
    margin: 20mm 8mm 10mm 8mm;
    /* Cabeçalho de continuação desenhado PELO NAVEGADOR na margem superior
       de cada folha 2+ — logo DATA URI (recurso inline renderiza em @page,
       o bug da imagem remota do Chromium 341947679 não se aplica). */
    @top-left {
      content: '';
      background: url('${logoUri}') left center / contain no-repeat;
      width: 34mm;
      height: 11mm;
      vertical-align: middle;
    }
    @top-center {
      content: '${esc(contactLine)}';
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 6.5pt;
      color: #555b52;
      white-space: normal;
      text-align: left;
      vertical-align: middle;
    }
    @top-right {
      content: '${esc(label)}\\A ORDEM DE SERVIÇO (OS) — PÁG. ' counter(page);
      white-space: pre-line;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 7pt;
      font-weight: 700;
      color: #154C6D;
      text-align: right;
      vertical-align: middle;
    }
  }
  /* FOLHA 1: margin boxes SUPRIMIDOS — a folha 1 abre com o cabeçalho
     completo do fluxo (OrderPrintView), ÚNICO e SEM duplicação. */
  @page :first {
    margin: 8mm 8mm 10mm 8mm;
    @top-left { content: none; background: none; width: 0; height: 0; }
    @top-center { content: none; }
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
  // Remove qualquer resíduo do mecanismo 0.0.881 (elemento fixed repetido)
  document.querySelectorAll('[data-os-continuation-header]').forEach((el) => el.remove())
}
