/**
 * [0.0.881] @page dinâmico da impressão da OS — cabeçalho de continuação nas
 * páginas 2+.
 *
 * HISTÓRICO: até a 0.0.880 o cabeçalho de continuação saía de PAGE MARGIN
 * BOXES (@top-left/@top-right dentro de @page, Chrome 131+). Na prática o
 * usuário provou com print que as folhas 2+ saíam SEM logo e SEM nome da
 * empresa — margin box com content: url() de imagem remota não chegou a
 * renderizar de forma confiável (recurso externo dentro de @page não é
 * garantido na primeira impressão; bug conhecido do Chromium 341947679).
 *
 * [0.0.881] ABORDAGEM: cabeçalho de continuação como ELEMENTO REAL de
 * impressão — `position: fixed` no topo (position: fixed se REPETE em todas
 * as folhas na impressão do Chrome) + UMA TABELA-LAYOUT com <thead> contendo
 * o espaçador que RESERVA a altura do cabeçalho em cada folha (o Chrome
 * repete <thead> de table-header-group a cada quebra). O corpo da OS fica
 * inteiro dentro do <tbody> — nada é desenhado por cima do cabeçalho
 * (medido no Chrome: thead + position:fixed sem sobreposição). SEM
 * break-before/after no fluxo: nenhuma folha fantasma é criada — com 1 item
 * a OS continua saindo em 1 folha.
 *
 * Folha 1: o cabeçalho completo (logo + MRT BUSMAR + contatos + OS nº) já é
 * renderizado no fluxo pelo OrderPrintView. O elemento fixed e o thead são
 * SUPRIMIDOS na folha 1 via @page :first (margin-top) + <thead> vazio na
 * primeira linha — ver CSS em main.css ([0.0.881] OS-CONT-HEADER).
 */

import pb from '@/lib/pocketbase/client'
import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'
import { formatCompanyAddressForPrint } from '@/lib/osPrintHeaderShared'

const STYLE_ID = 'mrt-os-print-page-rule'
const CONT_HEADER_ID = 'os-continuation-header'

export async function installOrderPrintPageRule(opts: { orderLabel: string }) {
  uninstallOrderPrintPageRule()

  // Logo e dados do company_profile (mesma fonte da folha 1).
  let logoUrl: string | null = null
  let legalName = 'MRT BUSMAR'
  let contactLine = ''
  try {
    const profile = await getCompanyProfile()
    if (profile) {
      logoUrl = getCompanyLogoUrl(profile) || null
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
    /* fallback: texto padrão abaixo */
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
  /* Cabeçalho de continuação: elemento REAL repetido em todas as folhas
     (position: fixed), desenhado DENTRO da margem superior de 18mm. O
     <thead> da tabela de espaçamento reserva a mesma altura no conteúdo de
     cada folha — nada do corpo da OS fica por baixo dele. */
  #${CONT_HEADER_ID} {
    position: fixed !important;
    top: 0mm !important;
    left: 0mm !important;
    right: 0mm !important;
    display: flex !important;
    align-items: center !important;
    gap: 4mm !important;
    background: #ffffff !important;
    border-bottom: 1.5px solid #2070A0 !important;
    padding: 1.5mm 0 2mm 0 !important;
  }
  #${CONT_HEADER_ID} .os-ch-logo {
    height: 13mm !important;
    max-width: 40mm !important;
    object-fit: contain !important;
    background: #ffffff !important;
  }
  #${CONT_HEADER_ID} .os-ch-name {
    font-family: 'Montserrat', 'Segoe UI', Arial, sans-serif !important;
    font-weight: 700 !important;
    font-size: 13pt !important;
    color: #22301E !important;
    line-height: 1.1 !important;
    letter-spacing: -0.2px !important;
  }
  #${CONT_HEADER_ID} .os-ch-slogan {
    font-family: 'Monotype Corsiva', 'Apple Chancery', cursive !important;
    font-style: italic !important;
    font-size: 9.5pt !important;
    color: #2070A0 !important;
    line-height: 1.2 !important;
  }
  #${CONT_HEADER_ID} .os-ch-contact {
    font-size: 7pt !important;
    color: #555b52 !important;
    line-height: 1.35 !important;
  }
  #${CONT_HEADER_ID} .os-ch-right {
    margin-left: auto !important;
    text-align: right !important;
    white-space: nowrap !important;
  }
  #${CONT_HEADER_ID} .os-ch-osnum {
    font-family: 'Segoe UI', Arial, sans-serif !important;
    font-weight: 700 !important;
    font-size: 13pt !important;
    color: #154C6D !important;
    line-height: 1.15 !important;
  }
  #${CONT_HEADER_ID} .os-ch-page {
    font-family: 'Segoe UI', Arial, sans-serif !important;
    font-size: 7pt !important;
    font-weight: 700 !important;
    color: #2070A0 !important;
    letter-spacing: 0.4px !important;
  }
  /* Reserva de altura em CADA folha: <thead> repetido do layout-table que
     envolve o corpo da OS. Sem break-before/after: nenhuma folha fantasma. */
  #os-print-area table.os-print-cont-table {
    width: 100% !important;
    border-collapse: collapse !important;
    display: table !important;
  }
  #os-print-area table.os-print-cont-table > thead {
    display: table-header-group !important;
    visibility: hidden !important;
  }
  #os-print-area table.os-print-cont-table > thead > tr > td,
  #os-print-area table.os-print-cont-table > thead > tr > th {
    height: 16mm !important;
    padding: 0 !important;
    border: none !important;
  }
}
`
  document.head.appendChild(style)

  // Elemento fixed (repetido pelo navegador em todas as folhas 2+; na folha 1
  // fica DEBAIXO do cabeçalho completo do fluxo, que o cobre com fundo branco).
  const header = document.createElement('div')
  header.id = CONT_HEADER_ID
  header.setAttribute('data-os-continuation-header', 'true')
  header.innerHTML = `
    ${logoUrl ? `<img class="os-ch-logo" src="${esc(logoUrl)}" alt="${esc(legalName)}" />` : `<div class="os-ch-logo" style="display:flex;align-items:center;justify-content:center;background:#2070A0;color:#ffffff;font-weight:700;font-size:13pt;">MB</div>`}
    <div>
      <div class="os-ch-name">${esc(legalName)}</div>
      <div class="os-ch-slogan">Solução em Corte e Dobra</div>
      ${contactLine ? `<div class="os-ch-contact">${esc(contactLine)}</div>` : ''}
    </div>
    <div class="os-ch-right">
      ${label ? `<div class="os-ch-osnum">${esc(label)}</div>` : ''}
      <div class="os-ch-page">ORDEM DE SERVIÇO (OS)</div>
    </div>
  `
  document.body.appendChild(header)
}

export function uninstallOrderPrintPageRule() {
  document.getElementById(STYLE_ID)?.remove()
  // Remoção por atributo (id antigo ou duplicado de sessões anteriores)
  document.querySelectorAll('style[data-os-print-page-rule]').forEach((el) => el.remove())
  document.querySelectorAll('[data-os-continuation-header]').forEach((el) => el.remove())
}

/**
 * [0.0.881] Envolve os filhos do corpo da impressão da OS numa TABLE de
 * espaçamento cujo <thead> (repetido em cada folha) reserva a altura do
 * cabeçalho de continuação. Idempotente: chamadas sucessivas reutilizam o
 * contêiner existente. Chamado pelos disparos de impressão ANTES do
 * window.print(). Deve ser desfeito com unwrapOrderPrintContTable().
 */
export function wrapOrderPrintContTable() {
  const area = document.getElementById('os-print-area')
  if (!area) return
  const body = area.querySelector<HTMLElement>('.os-print-body')
  if (!body || body.parentElement?.classList.contains('os-print-cont-table-wrap')) return
  if (document.getElementById('os-print-cont-table')) return

  const wrap = document.createElement('div')
  wrap.className = 'os-print-cont-table-wrap'
  const table = document.createElement('table')
  table.id = 'os-print-cont-table'
  table.className = 'os-print-cont-table'
  const thead = document.createElement('thead')
  const theadTr = document.createElement('tr')
  const theadTd = document.createElement('td')
  theadTr.appendChild(theadTd)
  thead.appendChild(theadTr)
  const tbody = document.createElement('tbody')
  const tbodyTr = document.createElement('tr')
  const tbodyTd = document.createElement('td')
  while (body.firstChild) tbodyTd.appendChild(body.firstChild)
  tbodyTr.appendChild(tbodyTd)
  tbody.appendChild(tbodyTr)
  table.appendChild(thead)
  table.appendChild(tbody)
  wrap.appendChild(table)
  body.appendChild(wrap)
}

export function unwrapOrderPrintContTable() {
  const table = document.getElementById('os-print-cont-table')
  if (!table) return
  const body = table.closest('.os-print-body')
  const tbodyTd = table.querySelector('tbody td')
  if (body && tbodyTd) {
    while (tbodyTd.firstChild)
      body.insertBefore(tbodyTd.firstChild, table.closest('.os-print-cont-table-wrap'))
    table.closest('.os-print-cont-table-wrap')?.remove()
  }
}
