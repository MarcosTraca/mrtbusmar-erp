// Utilitários de renderização, substituição de variáveis e padrões de etiquetas MRT Busmar

export const STORAGE_DEFAULT_LABEL_SIZE_KEY = 'mrt_busmar_default_label_size_v1'
export const STORAGE_DEFAULT_TEMPLATES_BY_DEST_KEY = 'mrt_busmar_default_templates_by_dest_v1'

export interface DefaultSizeConfig {
  width: number
  height: number
  label?: string
}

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
  return { width: 97, height: 50, label: '97 x 50 mm (Padrão Elgin L42 / OS MRT)' }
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
  const endVal =
    norm.endereco_obra || norm.endereco || norm.local || norm.local_entrega || 'Rua Maba, 381 - RJ'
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
