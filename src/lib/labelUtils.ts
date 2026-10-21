// Utilitários de renderização, substituição de variáveis e padrões de etiquetas MRT Busmar

export const STORAGE_DEFAULT_LABEL_SIZE_KEY = 'mrt_busmar_default_label_size_v1'
export const STORAGE_DEFAULT_TEMPLATES_BY_DEST_KEY = 'mrt_busmar_default_templates_by_dest_v1'

export interface DefaultSizeConfig {
  width: number
  height: number
  label?: string
}

// Geometria padrão física da folha térmica e da área útil imprimível (v0.0.186)
export const PHYSICAL_PAPER_WIDTH_MM = 104.1
export const PHYSICAL_PAPER_HEIGHT_MM = 50.8
export const USABLE_AREA_WIDTH_MM = 98.0
export const USABLE_AREA_HEIGHT_MM = 49.0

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
  return { width: 98, height: 49, label: '98 x 49 mm (Área útil / Papel 104,1 x 50,8 mm)' }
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

  // 1. Cliente / Razão Social
  const clientVal =
    norm.cliente ||
    norm.razao_social ||
    norm.nome_cliente ||
    norm.empresa ||
    norm.client ||
    'MRT Busmar Indústria'
  norm.cliente = clientVal
  norm.razao_social = clientVal
  norm.nome_cliente = clientVal
  norm.empresa = clientVal
  norm.client = clientVal

  // 2. Número da Ordem de Serviço
  const osVal =
    norm.os_numero ||
    norm.os ||
    norm.numero_os ||
    norm.numero ||
    norm.ordem_servico ||
    norm.so_number ||
    '01/2026'
  norm.os_numero = osVal
  norm.os = osVal
  norm.numero_os = osVal
  norm.numero = osVal
  norm.ordem_servico = osVal

  // 3. Data de Emissão
  const dataVal =
    norm.data ||
    norm.data_emissao ||
    norm.emissao ||
    norm.data_os ||
    new Date().toLocaleDateString('pt-BR')
  norm.data = dataVal
  norm.data_emissao = dataVal
  norm.emissao = dataVal
  norm.data_os = dataVal

  // 4. Vendedor / Responsável
  const vendVal = norm.vendedor || norm.responsavel || norm.vendedor_nome || 'Marcos Traça'
  norm.vendedor = vendVal
  norm.responsavel = vendVal
  norm.vendedor_nome = vendVal

  // 5. Proposta
  const propVal =
    norm.proposta || norm.numero_proposta || norm.proposta_numero || norm.ps || 'PS nº 1/26'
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
  const codVal =
    norm.codigo || norm.cod || norm.ref || norm.codigo_peca || norm.codigo_item || 'PRD-00142'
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
    'Serviço de corte e dobra'
  norm.descricao_peca = descVal
  norm.descricao = descVal
  norm.peca = descVal
  norm.servico = descVal
  norm.item = descVal
  norm.produto = descVal

  // 9. Quantidade de Peças
  const qtVal =
    norm.qt_pecas || norm.quantidade || norm.qtd || norm.qtde || norm.pecas || norm.qt || '10 UND'
  norm.qt_pecas = qtVal
  norm.quantidade = qtVal
  norm.qtd = qtVal
  norm.qtde = qtVal
  norm.pecas = qtVal

  // 10. Preço / Valor
  const precoVal = norm.preco || norm.valor || norm.preco_unitario || '45,90'
  norm.preco = precoVal
  norm.valor = precoVal
  norm.preco_unitario = precoVal

  // 11. Endereço da Obra
  const endVal = norm.endereco_obra || norm.endereco || norm.local || norm.local_entrega || ''
  norm.endereco_obra = endVal
  norm.endereco = endVal
  norm.local = endVal

  // 12. Solicitante
  const solVal = norm.solicitante || norm.contato || 'Comercial'
  norm.solicitante = solVal
  norm.contato = solVal

  // 13. Elevador / Posição
  const elevVal = norm.elev || norm.elevador || 'E-01'
  norm.elev = elevVal
  norm.elevador = elevVal

  // 14. Sequencial e Total
  const seqVal = norm.sequencial || norm.seq || '1'
  const seqTotVal = norm.sequencial_total || norm.seq_total || norm.total_seq || `${seqVal}/10`
  norm.sequencial = seqVal
  norm.seq = seqVal
  norm.sequencial_total = seqTotVal
  norm.seq_total = seqTotVal
  norm.total_seq = seqTotVal

  // 15. Campos Extras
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
    // Se estiver em modo preview e não houver variável conhecida, mantém para o usuário ver a tag
    if (isPreview) {
      return match
    }
    // Na impressão, se a tag não existir na lista, limpa para não sair {tag} feio no papel
    return ''
  })
}

/**
 * Adequa os elementos de qualquer modelo para Ordem de Serviço na área útil 98 x 49 mm:
 * Mantém o cabeçalho no topo (logo / razão social) e dispõe as informações completas da OS
 * logo abaixo do cabeçalho de forma limpa, compacta e legível (nº OS, data, cliente, vendedor,
 * proposta, OC/PC, código, descrição da peça e quantidade).
 */
export function buildStructuredOSElements(
  baseElements: any[] = [],
  _widthMm: number = 98,
  _heightMm: number = 49,
): any[] {
  // Identifica elementos de cabeçalho existentes (logo, imagem, nome da empresa no topo)
  const existingHeader = (baseElements || []).filter((el) => {
    if (!el) return false
    const y = Number(el.y_mm) || 0
    if (y > 11) return false
    if (el.type === 'image') return true
    const txt = String(el.content || '').toLowerCase()
    return (
      txt.includes('busmar') ||
      txt.includes('mrt') ||
      txt.includes('{razao_social}') ||
      txt.includes('{empresa}') ||
      el.type === 'rectangle'
    )
  })

  // Identifica se o usuário adicionou explicitamente algum elemento de código de barras no modelo dele
  const userBarcode = (baseElements || []).find((el) => el && el.type === 'barcode')

  const result: any[] = []

  // v0.0.189 — Solicitações do usuário Marcos Traça:
  // 1. "SUBIR TODO OS TEXTOS INCLUSIVE O CABEÇALHO EM 12 MM":
  //    No layout físico, o conteúdo estava com folga excessiva no topo e descendo além do centro.
  //    Todo o bloco de cabeçalho + informações é puxado para o topo útil (iniciando em 0.8mm)
  //    eliminando o deslocamento que empurrava as linhas para baixo em ~12mm.
  // 2. "AUMENTAR A LETRA DO CABEÇALHO PARA 4 MM":
  //    Na escala calibrada (fonte 10 ≈ 3mm impressos, PRINT_SCALE_FACTOR=1.5), 4mm impressos
  //    equivalem a: 4mm / 0.3mm = fonte 13.33 (ajustada para 13.3).
  // 3. "PADRONIZAR COMO TAMANHO DA FONTE DE 10 E APLICAR A PROPORÇÃO PARA O TAMANHO DAS OUTRAS FONTES E CALCULAR PARA CABER DENTRO DA ETIQUETA":
  //    - Fonte padrão dos campos de dados = 10 (OS, Cliente, Peça, Quantidade em destaque).
  //    - Fontes secundárias por proporção: Vendedor/Proposta e OC/Código = 9.2 (proporção 0.92 da base 10).
  //    - Cabeçalho razão social = 13.3 (4mm impressos).
  //    - Subtítulo do cabeçalho = 8.5 (proporção harmônica).
  //    - Posições Y compactadas e calculadas com precisão para caber com folga total
  //      na área útil de 98x49mm (termina em y ≈ 41mm, bem antes de 49mm, SEM corte e SEM fit-scale).

  if (existingHeader.length > 0) {
    // Preserva o cabeçalho original contido na faixa do topo ajustando para o topo e fonte 13.3
    existingHeader.forEach((hEl, idx) => {
      const isText = hEl.type === 'text'
      result.push({
        ...hEl,
        id: hEl.id || `os_header_${idx}`,
        y_mm: Math.max(1.8, Math.min(Number(hEl.y_mm) || 1.8, 2.2)),
        height_mm: isText ? 5.5 : Math.min(Number(hEl.height_mm) || 6, 6.5),
        fontSize: isText ? 13.3 : hEl.fontSize,
      })
    })
  } else {
    // Cabeçalho padrão: Razão Social com 4mm de altura impressa (fonte 13.3)
    result.push({
      id: 'os_head_title',
      type: 'text',
      x_mm: 1.5,
      y_mm: 1.8,
      width_mm: 95,
      height_mm: 5.5,
      content: 'MRT BUSMAR — INDÚSTRIA E COMÉRCIO',
      fontSize: 13.3, // 4mm impressos na escala calibrada (PRINT_SCALE_FACTOR 1.5)
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
      color: '#1E291B',
    })
    result.push({
      id: 'os_head_sub',
      type: 'text',
      x_mm: 1.5,
      y_mm: 7.4,
      width_mm: 95,
      height_mm: 3.2,
      content: 'SOLUÇÕES EM CORTE E DOBRA DE METAIS',
      fontSize: 8.5,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      textAlign: 'left',
      color: '#556350',
    })
  }

  // Linha divisória logo abaixo do cabeçalho
  result.push({
    id: 'os_head_divider',
    type: 'rectangle',
    x_mm: 1.5,
    y_mm: 10.8,
    width_mm: 95,
    height_mm: 0.4,
    fillColor: '#2D5A27',
    borderColor: '#2D5A27',
    borderWidth_mm: 0.4,
    borderStyle: 'solid',
  })

  // Bloco de Informações da OS estruturado abaixo do cabeçalho
  // Linha 1: Nº da OS + Data + Sequencial da Peça (VOL) — Base 10
  result.push({
    id: 'os_info_row1',
    type: 'text',
    x_mm: 1.5,
    y_mm: 11.6,
    width_mm: 95,
    height_mm: 4.8,
    content: 'OS Nº: {os_numero}    DATA: {data}    VOL: {sequencial_total}',
    fontSize: 10,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'left',
    color: '#0F172A',
  })

  // Linha 2: Cliente / Razão Social — Base 10
  result.push({
    id: 'os_info_row2',
    type: 'text',
    x_mm: 1.5,
    y_mm: 16.6,
    width_mm: 95,
    height_mm: 4.8,
    content: 'CLIENTE: {cliente}',
    fontSize: 10,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'left',
    color: '#1E293B',
  })

  // Linha 3: Vendedor + Proposta (PS) — Proporção harmônica 9.2
  result.push({
    id: 'os_info_row3',
    type: 'text',
    x_mm: 1.5,
    y_mm: 21.6,
    width_mm: 95,
    height_mm: 4.6,
    content: 'VENDEDOR: {vendedor}    |    PROPOSTA: {proposta}',
    fontSize: 9.2,
    fontFamily: 'Arial',
    fontWeight: 'normal',
    textAlign: 'left',
    color: '#334155',
  })

  // Linha 4: Pedido de Compra (OC/PC) + Código da Peça — Proporção harmônica 9.2
  result.push({
    id: 'os_info_row4',
    type: 'text',
    x_mm: 1.5,
    y_mm: 26.4,
    width_mm: 95,
    height_mm: 4.6,
    content: 'OC / PEDIDO: {oc}    |    CÓDIGO: {codigo}',
    fontSize: 9.2,
    fontFamily: 'Arial',
    fontWeight: 'normal',
    textAlign: 'left',
    color: '#334155',
  })

  // Linha 5: Descrição da Peça / Serviço — Base 10
  result.push({
    id: 'os_info_row5',
    type: 'text',
    x_mm: 1.5,
    y_mm: 31.2,
    width_mm: 95,
    height_mm: 5.0,
    content: 'PEÇA: {descricao_peca}',
    fontSize: 10,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'left',
    color: '#0F172A',
  })

  // Linha 6: Quantidade de Peças em destaque — Base 10 (verde)
  // Se houver código de barras explicitamente adicionado pelo usuário no modelo, divide horizontalmente;
  // senão, ocupa largura inteira (95mm), terminando em y = 36.4 + 5.2 = 41.6 mm (com folga confortável de ~7.4mm até 49mm).
  result.push({
    id: 'os_info_row6',
    type: 'text',
    x_mm: 1.5,
    y_mm: 36.4,
    width_mm: userBarcode ? 48 : 95,
    height_mm: 5.2,
    content: 'QUANTIDADE: {qt_pecas}',
    fontSize: 10,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'left',
    color: '#15803D',
  })

  // Código de barras: SÓ é adicionado se existir no modelo salvo do usuário
  if (userBarcode) {
    result.push({
      ...userBarcode,
      id: userBarcode.id || 'os_info_barcode',
      type: 'barcode',
      x_mm: Math.max(50.5, Number(userBarcode.x_mm) || 50.5),
      y_mm: 36.4,
      width_mm: Math.min(46, Number(userBarcode.width_mm) || 46),
      height_mm: Math.min(10.5, Number(userBarcode.height_mm) || 10.5),
      content: userBarcode.content || '{codigo}',
      barcodeFormat: userBarcode.barcodeFormat || 'CODE128',
      displayValue: userBarcode.displayValue !== false,
      fontSize: 8.5,
    })
  }

  // IMPORTANTE: Endereço/Bairro/Estado/Local NÃO são incluídos na etiqueta da OS!
  // Conforme solicitação do usuário, a etiqueta da OS deve conter apenas o que foi definido:
  // Cabeçalho (logo + razão social), OS nº, Data, Cliente, Vendedor, Proposta, OC/PC, Código, Peça e Quantidade.

  return result
}
