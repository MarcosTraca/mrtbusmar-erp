// Utilitários de renderização, substituição de variáveis e padrões de etiquetas MRT Busmar

export const STORAGE_DEFAULT_LABEL_SIZE_KEY = 'mrt_busmar_default_label_size_v1'
export const STORAGE_DEFAULT_TEMPLATES_BY_DEST_KEY = 'mrt_busmar_default_templates_by_dest_v1'

export interface DefaultSizeConfig {
  width: number
  height: number
  label?: string
}

// Geometria padrão física da etiqueta térmica MRT 100 x 50 mm (paisagem, v0.0.675)
export const PHYSICAL_PAPER_WIDTH_MM = 100.0
export const PHYSICAL_PAPER_HEIGHT_MM = 50.0
export const USABLE_AREA_WIDTH_MM = 100.0
export const USABLE_AREA_HEIGHT_MM = 50.0

export function getDefaultLabelSize(): DefaultSizeConfig {
  try {
    const raw = localStorage.getItem(STORAGE_DEFAULT_LABEL_SIZE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && parsed.width && parsed.height) {
        return parsed
      }
    }
  } catch {
    /* ignore */
  }
  return { width: 100, height: 50, label: '100 x 50 mm (Etiqueta padrão MRT paisagem)' }
}

export function setDefaultLabelSize(size: DefaultSizeConfig): void {
  try {
    localStorage.setItem(STORAGE_DEFAULT_LABEL_SIZE_KEY, JSON.stringify(size))
  } catch {
    /* ignore */
  }
}

export function getDefaultTemplateForDestination(dest: string): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_DEFAULT_TEMPLATES_BY_DEST_KEY)
    if (raw) {
      const map = JSON.parse(raw)
      return map[dest] || null
    }
  } catch {
    /* ignore */
  }
  return null
}

export function setDefaultTemplateForDestination(dest: string, templateId: string): void {
  try {
    const raw = localStorage.getItem(STORAGE_DEFAULT_TEMPLATES_BY_DEST_KEY)
    const map = raw ? JSON.parse(raw) : {}
    map[dest] = templateId
    localStorage.setItem(STORAGE_DEFAULT_TEMPLATES_BY_DEST_KEY, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

/**
 * Normaliza e enriquece o mapa de variáveis para garantir que qualquer sinônimo
 * usado no modelo ({cliente}, {razao_social}, {os_numero}, {os}, {descricao_peca}, etc.)
 * seja substituído com o mesmo dado em miniatura e impressão.
 */
export function normalizeLabelVariables(
  rawVars: Record<string, string | number | undefined | null>,
): Record<string, string> {
  const norm: Record<string, string> = {}

  // Copia os valores originais em minúsculas
  Object.entries(rawVars || {}).forEach(([k, v]) => {
    norm[k.toLowerCase().trim()] = v !== undefined && v !== null ? String(v) : ''
  })

  // 1. Cliente
  const clientVal = norm.cliente || norm.nome_cliente || norm.client || ''
  norm.cliente = clientVal
  norm.nome_cliente = clientVal
  norm.client = clientVal

  // Razão Social / Nome da Empresa MRT (se informado, preserva; se vazio, não confunde com cliente)
  const empresaVal = norm.empresa || norm.razao_social || 'MRT BUSMAR IND. COM. E SERVIÇOS LTDA.'
  norm.empresa = empresaVal
  norm.razao_social = empresaVal

  // 2. Número da Ordem de Serviço
  const osVal =
    norm.os_numero ||
    norm.os ||
    norm.numero_os ||
    norm.numero ||
    norm.ordem_servico ||
    norm.so_number ||
    ''
  norm.os_numero = osVal
  norm.os = osVal
  norm.numero_os = osVal
  norm.numero = osVal
  norm.ordem_servico = osVal

  // 3. Data de Emissão
  // 0.0.694 — SANITIZAÇÃO DE DATETIME: um valor cru do PocketBase
  // ("2026-11-13 21:32:40.000Z") chegava até o template e saía embaralhado
  // ("13 21:32:40 / 11 / 2026", segundos incluídos). Qualquer valor que pareça
  // ISO/datetime é reformatado para DD/MM/AAAA, SEM hora e SEM segundos.
  const formatLabelDate = (v: string): string => {
    const s = String(v || '').trim()
    if (!s) return ''
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (iso) {
      return `${iso[3]}/${iso[2]}/${iso[1]}`
    }
    const br = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/)
    if (br) return `${br[1]}/${br[2]}/${br[3]}`
    try {
      const d = new Date(s)
      if (!isNaN(d.getTime()) && /\d/.test(s)) {
        return d.toLocaleDateString('pt-BR')
      }
    } catch {
      /* ignora */
    }
    return s
  }
  const dataVal = formatLabelDate(
    norm.data || norm.data_emissao || norm.emissao || norm.data_os || '',
  )
  norm.data = dataVal
  norm.data_emissao = dataVal
  norm.emissao = dataVal
  norm.data_os = dataVal

  // 4. Vendedor / Responsável
  const vendVal = norm.vendedor || norm.responsavel || norm.vendedor_nome || ''
  norm.vendedor = vendVal
  norm.responsavel = vendVal
  norm.vendedor_nome = vendVal

  // 5. Proposta
  const propVal = norm.proposta || norm.numero_proposta || norm.proposta_numero || norm.ps || ''
  norm.proposta = propVal
  norm.numero_proposta = propVal
  norm.proposta_numero = propVal
  norm.ps = propVal

  // 6. Pedido de Compra / Ordem de Compra (OC)
  const ocVal =
    norm.oc || norm.ordem_compra || norm.pc || norm.pedido_compra || norm.numero_oc || ''
  norm.oc = ocVal
  norm.ordem_compra = ocVal
  norm.pc = ocVal
  norm.pedido_compra = ocVal

  // 7. Código da Peça / Produto
  const codVal = norm.codigo || norm.cod || norm.ref || norm.codigo_peca || norm.codigo_item || ''
  norm.codigo = codVal
  norm.cod = codVal
  norm.ref = codVal
  norm.codigo_peca = codVal
  norm.codigo_item = codVal

  // 8. Descrição da Peça / Serviço
  const descVal =
    norm.descricao_peca ||
    norm.descricao ||
    norm.peca ||
    norm.servico ||
    norm.item ||
    norm.produto ||
    norm.descricao_do_item ||
    ''
  norm.descricao_peca = descVal
  norm.descricao = descVal
  norm.peca = descVal
  norm.servico = descVal
  norm.item = descVal
  norm.produto = descVal

  // 9. Quantidade de Peças
  const qtVal =
    norm.qt_pecas || norm.quantidade || norm.qtd || norm.qtde || norm.pecas || norm.qt || ''
  norm.qt_pecas = qtVal
  norm.quantidade = qtVal
  norm.qtd = qtVal
  norm.qtde = qtVal
  norm.pecas = qtVal

  // 10. Preço / Valor — 0.0.694: SEM fallback '45,90'; o editor abre zerado
  // (regra do usuário: campos vazios a não ser que venham de CARREGAR OS).
  const precoVal = norm.preco || norm.valor || norm.preco_unitario || ''
  norm.preco = precoVal
  norm.valor = precoVal
  norm.preco_unitario = precoVal

  // 11. Endereço da Empresa / Obra / Completo
  const endVal =
    norm.endereco ||
    norm.endereco_obra ||
    norm.local ||
    norm.local_entrega ||
    norm.rua ||
    norm.logradouro ||
    ''
  norm.endereco = endVal
  norm.endereco_obra = endVal
  norm.local = endVal
  norm.rua = endVal
  norm.logradouro = endVal

  const endCompletoVal = norm.endereco_completo || endVal
  norm.endereco_completo = endCompletoVal

  // 12. WhatsApp e Telefone de Contato da Empresa
  const whatsVal = norm.whatsapp || norm.whats || norm.zap || norm.celular || ''
  norm.whatsapp = whatsVal
  norm.whats = whatsVal
  norm.zap = whatsVal
  norm.celular = whatsVal

  const telVal = norm.telefone || norm.fone || norm.tel || ''
  norm.telefone = telVal
  norm.fone = telVal
  norm.tel = telVal

  // 13. Solicitante
  const solVal = norm.solicitante || norm.contato || ''
  norm.solicitante = solVal
  norm.contato = solVal

  // 14. Elevador / Posição — 0.0.694: SEM fallback 'E-01' (campo zerado por padrão)
  const elevVal = norm.elev || norm.elevador || ''
  norm.elev = elevVal
  norm.elevador = elevVal

  // 15. Sequencial e Total — 0.0.694: SEM fallback '1'/'1/10' (zerados por padrão;
  // os valores reais são injetados por CARREGAR OS e pelo modal da impressão da OS)
  const seqVal = norm.sequencial || norm.seq || ''
  const seqTotVal = norm.sequencial_total || norm.seq_total || norm.total_seq || ''
  norm.sequencial = seqVal
  norm.seq = seqVal
  norm.sequencial_total = seqTotVal
  norm.seq_total = seqTotVal
  norm.total_seq = seqTotVal

  // 16. Campos Extras
  norm.campo_1 = norm.campo_1 || ''
  norm.campo_2 = norm.campo_2 || ''
  norm.campo_3 = norm.campo_3 || ''
  norm.campo_extra_1 = norm.campo_extra_1 || ''
  norm.campo_extra_2 = norm.campo_extra_2 || ''

  return norm
}

/**
 * Substitui tags {variavel} no texto do elemento pelo valor correspondente.
 */
export function resolveLabelContent(
  text: string,
  variables: Record<string, string>,
  isPreview: boolean = false,
): string {
  if (!text) return ''
  const normVars = normalizeLabelVariables(variables)

  return text.replace(/\{([^{}]+)\}/gi, (match, rawKey) => {
    const key = String(rawKey).trim().toLowerCase()
    if (normVars[key] !== undefined && normVars[key] !== null) {
      return normVars[key]
    }
    // Se a variável estiver definida no mapa (mesmo vazia ou com valor padrão), foi tratada
    // Se não encontrada e estiver em modo preview, mantém a tag legível;
    // se for impressão de tag não reconhecida, retorna vazio para não sujar o papel.
    if (isPreview) {
      return match
    }
    return ''
  })
}

/**
 * 0.0.700 — Detecta se o modelo usa PELO MENOS UM campo dinâmico de dados
 * ({os_numero}, {cliente}, {proposta}, QR/barcode…). Elementos só com texto
 * estático (razão social, endereço, WhatsApp) NÃO contam: um modelo com apenas
 * o cabeçalho da empresa causava miniatura e impressão "em branco" (só logo +
 * endereço), mesmo com os dados corretos no painel do modal.
 */
export function hasDynamicLabelTokens(elements: any[]): boolean {
  if (!Array.isArray(elements)) return false
  const staticKeys = new Set([
    'empresa',
    'razao_social',
    'whatsapp',
    'whats',
    'telefone',
    'endereco',
    'rua',
    'logradouro',
    'logo',
    'logo_empresa',
  ])
  return elements.some((el) => {
    if (!el || el.type === 'image' || el.type === 'barcode' || el.type === 'qrcode') return false
    const content = String(el.content || '')
    const matches = content.match(/\{([^{}]+)\}/g) || []
    return matches.some((m: string) => {
      const key = m.slice(1, -1).trim().toLowerCase()
      return !staticKeys.has(key)
    })
  })
}

/**
 * 0.0.700 — Modelo da OS só com cabeçalho estático (logo/empresa/endereço)?
 * Anexa as linhas de dados da OS (nº, data, cliente, vendedor, proposta, OC,
 * código, descrição, quantidade) ABAIXO do cabeçalho existente, sem apagar
 * nada do que o usuário salvou. Se o modelo já usa qualquer campo dinâmico,
 * volta intocado.
 */
export function appendOSDataRowsToTemplate(
  elements: any[],
  widthMm: number = 100,
  heightMm: number = 50,
): any[] {
  const base = Array.isArray(elements) ? elements : []
  if (hasDynamicLabelTokens(base)) return base

  const w = Math.max(20, Number(widthMm) || 100)
  const h = Math.max(20, Number(heightMm) || 50)

  const dataRows = buildStructuredOSElements([], w, h).filter(
    (el) => el.type === 'text' && String(el.id || '').startsWith('os_info_'),
  )
  if (dataRows.length === 0) return base

  // Posiciona o bloco de dados logo abaixo do conteúdo existente do modelo
  // (cabeçalho), nunca antes de 8.5mm nem além da altura da etiqueta.
  // 0.0.700: se o espaço restante for menor que o bloco natural (30.2mm),
  // COMPRIME o espaçamento entre as linhas (as fontes seguem legíveis — o
  // rasterizador faz auto-fit por linha) em vez de deixar a última linha
  // vazar para fora da etiqueta de 50mm.
  // 0.0.1420: geometria relativa ao TAMANHO CONFIGURADO da etiqueta (w x h) —
  // o bloco de dados era desenhado para 100x50 e, em etiquetas de outro
  // tamanho (ex.: 50x100, 98x49), as linhas caíam fora da área útil.
  const bottomLimit = h - 0.8
  const yRatio = h / 50
  const naturalTop = 8.5 * yRatio
  const naturalBottom = 38.7 * yRatio
  const naturalSpan = naturalBottom - naturalTop

  const maxY = base.reduce(
    (acc, el) => Math.max(acc, (Number(el?.y_mm) || 0) + (Number(el?.height_mm) || 0)),
    0,
  )
  const top = Math.min(Math.max(maxY + 1.2, naturalTop), bottomLimit - 12 * yRatio)
  const available = Math.max(bottomLimit - top, 12 * yRatio)
  const factor = available < naturalSpan ? available / naturalSpan : 1

  return [
    ...base,
    ...dataRows.map((el) => ({
      ...el,
      // Largura acompanha a etiqueta configurada; x/x+largura sempre dentro
      // da área útil (com margem de 1.5mm de cada lado).
      x_mm: 1.5,
      width_mm: Math.max(10, w - 3),
      y_mm: +(top + ((Number(el.y_mm) || naturalTop) - naturalTop) * factor).toFixed(2),
      // 0.0.1420: quando o bloco é comprimido, ALTURA e FONTE das caixas
      // acompanham o mesmo fator — sem isso as caixas de 4.8mm se sobrepõem
      // (espaçamento menor que a altura) e o texto de uma linha invade o da
      // seguinte. O rasterizador continua com auto-fit dentro de cada caixa.
      height_mm: +((Number(el.height_mm) || 4.8) * factor).toFixed(2),
      fontSize: +((Number(el.fontSize) || 10) * Math.max(factor, 0.8)).toFixed(2),
    })),
  ]
}

/**
 * Adequa os elementos de qualquer modelo para Ordem de Serviço na área útil 100 x 50 mm:
 * Mantém o cabeçalho no topo (logo / razão social) e dispõe as informações completas da OS
 * logo abaixo do cabeçalho de forma limpa, compacta e legível (nº OS, data, cliente, vendedor,
 * proposta, OC/PC, código, descrição da peça e quantidade).
 */
export function buildStructuredOSElements(
  baseElements: any[] = [],
  _widthMm: number = 100,
  _heightMm: number = 50,
): any[] {
  // SE O USUÁRIO JÁ TEM ELEMENTOS SALVOS NO MODELO:
  // Preserva integralmente os elementos salvos pelo usuário (posições, textos, fontes, tamanhos, logo).
  // Apenas garante que a razão social ao lado da logo fique em 1 linha e que a logo não seja distorcida.
  if (Array.isArray(baseElements) && baseElements.length > 0) {
    const hasLogo = baseElements.some(
      (el) => el && el.type === 'image' && (Number(el.y_mm) || 0) <= 12,
    )

    return baseElements.map((el, idx) => {
      if (!el) return el

      // Se for texto do cabeçalho da empresa ao lado da logo
      if (el.type === 'text') {
        const txt = String(el.content || '').toLowerCase()
        const isHeaderTitle =
          txt.includes('busmar') ||
          txt.includes('mrt') ||
          txt.includes('{razao_social}') ||
          txt.includes('{empresa}')

        if (isHeaderTitle && (Number(el.y_mm) || 0) <= 8) {
          const x = Number(el.x_mm) || (hasLogo ? 18 : 1.5)
          return {
            ...el,
            id: el.id || `custom_el_${idx}`,
            x_mm: x,
            width_mm: Math.max(Number(el.width_mm) || 0, 96 - x),
            // Fonte calibrada para 1 linha
            fontSize: Math.min(Number(el.fontSize) || 12, 11),
          }
        }
      }

      return {
        ...el,
        id: el.id || `custom_el_${idx}`,
      }
    })
  }

  // Fallback seguro caso o modelo esteja sem elementos cadastrados:
  const result: any[] = []

  result.push({
    id: 'os_head_title',
    type: 'text',
    x_mm: 1.5,
    y_mm: 1.8,
    width_mm: 95,
    height_mm: 4.8,
    content: 'MRT BUSMAR — INDÚSTRIA E COMÉRCIO',
    fontSize: 11.5,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'left',
    color: '#1E291B',
  })

  result.push({
    id: 'os_head_divider',
    type: 'rectangle',
    x_mm: 1.5,
    y_mm: 7.2,
    width_mm: 95,
    height_mm: 0.4,
    fillColor: '#2D5A27',
    borderColor: '#2D5A27',
    borderWidth_mm: 0.4,
    borderStyle: 'solid',
  })

  result.push({
    id: 'os_info_row1',
    type: 'text',
    x_mm: 1.5,
    y_mm: 8.5,
    width_mm: 95,
    height_mm: 4.8,
    content: 'OS Nº: {os_numero}    DATA: {data}    VOL: {sequencial_total}',
    fontSize: 10,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'left',
    color: '#0F172A',
  })

  result.push({
    id: 'os_info_row2',
    type: 'text',
    x_mm: 1.5,
    y_mm: 13.5,
    width_mm: 95,
    height_mm: 4.8,
    content: 'CLIENTE: {cliente}',
    fontSize: 10,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'left',
    color: '#1E293B',
  })

  result.push({
    id: 'os_info_row3',
    type: 'text',
    x_mm: 1.5,
    y_mm: 18.5,
    width_mm: 95,
    height_mm: 4.6,
    content: 'VENDEDOR: {vendedor}    |    PROPOSTA: {proposta}',
    fontSize: 9.2,
    fontFamily: 'Arial',
    fontWeight: 'normal',
    textAlign: 'left',
    color: '#334155',
  })

  result.push({
    id: 'os_info_row4',
    type: 'text',
    x_mm: 1.5,
    y_mm: 23.3,
    width_mm: 95,
    height_mm: 4.6,
    content: 'OC / PEDIDO: {oc}    |    CÓDIGO: {codigo}',
    fontSize: 9.2,
    fontFamily: 'Arial',
    fontWeight: 'normal',
    textAlign: 'left',
    color: '#334155',
  })

  result.push({
    id: 'os_info_row5',
    type: 'text',
    x_mm: 1.5,
    y_mm: 28.1,
    width_mm: 95,
    height_mm: 5.0,
    content: 'PEÇA: {descricao_peca}',
    fontSize: 10,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'left',
    color: '#0F172A',
  })

  result.push({
    id: 'os_info_row6',
    type: 'text',
    x_mm: 1.5,
    y_mm: 33.5,
    width_mm: 95,
    height_mm: 5.2,
    content: 'QUANTIDADE: {qt_pecas}',
    fontSize: 10,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'left',
    color: '#15803D',
  })

  return result
}
