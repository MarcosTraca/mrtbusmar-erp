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

  // 11. Endereço da Empresa / Obra / Completo
  const endVal =
    norm.endereco ||
    norm.endereco_obra ||
    norm.local ||
    norm.local_entrega ||
    norm.rua ||
    norm.logradouro ||
    'Rua Maba, 381 - Parada de Lucas'
  norm.endereco = endVal
  norm.endereco_obra = endVal
  norm.local = endVal
  norm.rua = endVal
  norm.logradouro = endVal

  const endCompletoVal = norm.endereco_completo || `${endVal} - Rio de Janeiro/RJ - CEP 21041-070`
  norm.endereco_completo = endCompletoVal

  // 12. WhatsApp e Telefone de Contato da Empresa
  const whatsVal = norm.whatsapp || norm.whats || norm.zap || norm.celular || '(21) 97993-0116'
  norm.whatsapp = whatsVal
  norm.whats = whatsVal
  norm.zap = whatsVal
  norm.celular = whatsVal

  const telVal = norm.telefone || norm.fone || norm.tel || '(21) 3452-8770'
  norm.telefone = telVal
  norm.fone = telVal
  norm.tel = telVal

  // 13. Solicitante
  const solVal = norm.solicitante || norm.contato || 'Comercial'
  norm.solicitante = solVal
  norm.contato = solVal

  // 14. Elevador / Posição
  const elevVal = norm.elev || norm.elevador || 'E-01'
  norm.elev = elevVal
  norm.elevador = elevVal

  // 15. Sequencial e Total
  const seqVal = norm.sequencial || norm.seq || '1'
  const seqTotVal = norm.sequencial_total || norm.seq_total || norm.total_seq || `${seqVal}/10`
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
  // Se o modelo base tiver 2 ou mais elementos estruturados e personalizados pelo usuário,
  // preservamos integralmente os elementos do modelo, garantindo apenas que elementos de
  // cabeçalho não trepem e que variáveis mapeadas sejam substituídas.
  const hasCustomElements = (baseElements || []).length > 2
  const customHasOsVariable = (baseElements || []).some(
    (el) => el && typeof el.content === 'string' && el.content.includes('{os'),
  )

  // Se o modelo já for uma etiqueta rica montada pelo usuário no editor contendo tags de OS ou contato:
  if (hasCustomElements && customHasOsVariable) {
    // Retorna todos os elementos do modelo, preservando endereço, WhatsApp e campos extras!
    // Apenas alinha o cabeçalho caso logo e texto estejam em conflito
    return (baseElements || []).map((el, idx) => {
      // Se for elemento de texto de cabeçalho ao lado da logo
      if (el.type === 'text') {
        const txt = String(el.content || '').toLowerCase()
        const isHeaderTitle =
          txt.includes('busmar') ||
          txt.includes('mrt') ||
          txt.includes('{razao_social}') ||
          txt.includes('{empresa}')
        if (isHeaderTitle && (Number(el.y_mm) || 0) <= 8) {
          // Garante largura suficiente para ficar em UMA linha ao lado da logo
          const x = Number(el.x_mm) || 1.5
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

  // Identifica elementos de cabeçalho existentes (logo, imagem, nome da empresa no topo)
  const existingLogo = (baseElements || []).find(
    (el) => el && el.type === 'image' && (Number(el.y_mm) || 0) <= 12,
  )

  // Identifica se há elementos extras definidos pelo usuário no modelo (ex: endereço, whatsapp, rodapé)
  const userExtraElements = (baseElements || []).filter((el) => {
    if (!el) return false
    const content = String(el.content || '').toLowerCase()
    return (
      content.includes('endereco') ||
      content.includes('whats') ||
      content.includes('zap') ||
      content.includes('telefone') ||
      content.includes('contato') ||
      content.includes('rua') ||
      content.includes('bairro') ||
      content.includes('campo_extra')
    )
  })

  // Identifica se o usuário adicionou explicitamente algum elemento de código de barras no modelo dele
  const userBarcode = (baseElements || []).find((el) => el && el.type === 'barcode')

  const result: any[] = []

  // Dimensões do cabeçalho em 1 linha ao lado da logo:
  // Se existir logo, posiciona a logo à esquerda (tamanho nítido e proporção correta: ~16x8mm)
  // e o texto da razão social exatamente à direita em UMA LINHA sem trepar.
  let headerTextX = 1.5
  let headerTextWidth = 95

  if (existingLogo) {
    const logoW = Math.min(Math.max(Number(existingLogo.width_mm) || 16, 12), 18)
    const logoH = Math.min(Math.max(Number(existingLogo.height_mm) || 8, 6), 9)
    result.push({
      ...existingLogo,
      id: existingLogo.id || 'os_header_logo',
      x_mm: 1.5,
      y_mm: 1.8,
      width_mm: logoW,
      height_mm: logoH,
    })
    headerTextX = 1.5 + logoW + 2.0 // Inicia logo após a logo com margem de 2mm
    headerTextWidth = Math.max(30, 96.5 - headerTextX)
  }

  // Cabeçalho da Razão Social em UMA linha ao lado da logo:
  // Fonte calibrada (11.5pt) e largura total disponível para NÃO quebrar em 2 linhas
  result.push({
    id: 'os_head_title',
    type: 'text',
    x_mm: headerTextX,
    y_mm: 1.8,
    width_mm: headerTextWidth,
    height_mm: 4.8,
    content: 'MRT BUSMAR — INDÚSTRIA E COMÉRCIO',
    fontSize: existingLogo ? 11.2 : 12.5,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'left',
    color: '#1E291B',
  })

  // Linha 2 do cabeçalho: Subtítulo ou Endereço + WhatsApp se existirem
  const hasUserContactInHeader = userExtraElements.length > 0
  const headerSubContent = hasUserContactInHeader
    ? 'TEL/WHATSAPP: {whatsapp}  |  {endereco}'
    : 'SOLUÇÕES EM CORTE E DOBRA DE METAIS'

  result.push({
    id: 'os_head_sub',
    type: 'text',
    x_mm: headerTextX,
    y_mm: 6.2,
    width_mm: headerTextWidth,
    height_mm: 3.4,
    content: headerSubContent,
    fontSize: 8.2,
    fontFamily: 'Arial',
    fontWeight: 'normal',
    textAlign: 'left',
    color: '#475569',
  })

  // Linha divisória logo abaixo do cabeçalho
  result.push({
    id: 'os_head_divider',
    type: 'rectangle',
    x_mm: 1.5,
    y_mm: 10.4,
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

  // Se houver elementos de endereço/whatsapp no modelo do usuário, inclui na parte inferior
  if (userExtraElements.length > 0) {
    userExtraElements.forEach((uEl, idx) => {
      // Posiciona como rodapé elegante logo abaixo da quantidade ou aproveitando o espaço inferior
      result.push({
        ...uEl,
        id: uEl.id || `os_user_extra_${idx}`,
        y_mm: Math.max(42.0, Math.min(Number(uEl.y_mm) || 42.0, 44.5)),
        height_mm: Math.min(Number(uEl.height_mm) || 3.5, 4.0),
        fontSize: Math.min(Number(uEl.fontSize) || 8.0, 8.0),
      })
    })
  }

  return result
}
