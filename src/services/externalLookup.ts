export interface BrasilApiCnpjResponse {
  cnpj: string
  razao_social?: string
  nome_fantasia?: string
  estabelecimento?: {
    cnpj?: string
    nome_fantasia?: string
    situacao_cadastral?: string
    data_inicio_atividade?: string
    tipo_logradouro?: string
    logradouro?: string
    numero?: string
    complemento?: string
    bairro?: string
    cep?: string
    email?: string
    ddd1?: string
    telefone1?: string
    ddd2?: string
    telefone2?: string
    estado?: {
      sigla?: string
      nome?: string
    }
    cidade?: {
      nome?: string
    }
    inscricoes_estaduais?: Array<{
      inscricao_estadual?: string
      ativo?: boolean
      estado?: { sigla?: string }
    }>
    cnae_fiscal_principal?: {
      codigo?: number
      descricao?: string
    }
  }
  // Campos alternativos de outras versões da API ou da ReceitaWS
  logradouro?: string
  numero?: string
  complemento?: string
  bairro?: string
  municipio?: string
  uf?: string
  cep?: string
  email?: string
  telefone?: string
  cnae_fiscal_descricao?: string
  inscricao_estadual?: string
}

export interface ViaCepResponse {
  cep: string
  logradouro: string
  complemento: string
  bairro: string
  localidade: string
  uf: string
  erro?: boolean | string
}

export interface CnpjLookupResult {
  razao_social?: string
  nome_fantasia?: string
  inscricao_estadual?: string
  email?: string
  telefone?: string
  cep?: string
  logradouro?: string
  numero?: string
  complemento?: string
  bairro?: string
  cidade?: string
  municipio?: string
  uf?: string
  cnae?: string
  data_inicio_atividade?: string
  ddd_telefone_1?: string
}

export function cleanDigits(val: string): string {
  return (val || '').replace(/\D/g, '')
}

export function formatCnpj(val: string): string {
  const digits = cleanDigits(val).slice(0, 14)
  if (digits.length <= 2) return digits
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`
}

export function formatCep(val: string): string {
  const digits = cleanDigits(val).slice(0, 8)
  if (digits.length <= 5) return digits
  return `${digits.slice(0, 5)}-${digits.slice(5)}`
}

export function formatCpf(val: string): string {
  const digits = cleanDigits(val).slice(0, 11)
  if (digits.length <= 3) return digits
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`
}

export function formatPhone(val: string): string {
  const digits = cleanDigits(val).slice(0, 11)
  if (digits.length <= 2) return digits.length ? `(${digits}` : ''
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`
}

/**
 * Consulta CNPJ na BrasilAPI (v1) com fallback para ReceitaWS se necessário.
 */
export async function lookupCnpj(rawCnpj: string): Promise<CnpjLookupResult> {
  const digits = cleanDigits(rawCnpj)
  if (digits.length !== 14) {
    throw new Error('Informe um CNPJ válido com 14 dígitos.')
  }

  // Tentativa 1: BrasilAPI
  try {
    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digits}`, {
      headers: { Accept: 'application/json' },
    })

    if (res.ok) {
      const data: BrasilApiCnpjResponse = await res.json()
      const est = data.estabelecimento || {}

      let ie = ''
      if (est.inscricoes_estaduais && est.inscricoes_estaduais.length > 0) {
        // Dá preferência a IE ativa
        const activeIe = est.inscricoes_estaduais.find((item) => item.ativo)
        ie = activeIe?.inscricao_estadual || est.inscricoes_estaduais[0]?.inscricao_estadual || ''
      } else if (data.inscricao_estadual) {
        ie = data.inscricao_estadual
      }

      let phone = ''
      if (est.ddd1 && est.telefone1) {
        phone = `(${est.ddd1}) ${est.telefone1}`
      } else if (data.telefone) {
        phone = data.telefone
      }

      const logradouro =
        [est.tipo_logradouro, est.logradouro].filter(Boolean).join(' ') || data.logradouro || ''
      const cnae = est.cnae_fiscal_principal?.descricao || data.cnae_fiscal_descricao || ''
      const cidadeNome = est.cidade?.nome || data.municipio || ''
      const phoneFormatted = phone ? formatPhone(phone) : ''

      return {
        razao_social: data.razao_social || data.nome_fantasia || '',
        nome_fantasia: est.nome_fantasia || data.nome_fantasia || '',
        inscricao_estadual: ie,
        email: est.email || data.email || '',
        telefone: phoneFormatted,
        ddd_telefone_1: phoneFormatted,
        cep: est.cep ? formatCep(est.cep) : data.cep ? formatCep(data.cep) : '',
        logradouro,
        numero: est.numero || data.numero || '',
        complemento: est.complemento || data.complemento || '',
        bairro: est.bairro || data.bairro || '',
        cidade: cidadeNome,
        municipio: cidadeNome,
        uf: est.estado?.sigla || data.uf || '',
        cnae,
        data_inicio_atividade: est.data_inicio_atividade || '',
      }
    }
  } catch (err) {
    // continua para fallback
  }

  // Tentativa 2: ReceitaWS via JSONP ou fetch direto
  try {
    const res = await fetch(`https://receitaws.com.br/v1/cnpj/${digits}`, {
      headers: { Accept: 'application/json' },
    })
    if (res.ok) {
      const data = await res.json()
      if (data.status === 'ERROR') {
        throw new Error(data.message || 'CNPJ não encontrado.')
      }
      const receitaWsPhone = data.telefone ? formatPhone(data.telefone) : ''
      return {
        razao_social: data.nome || data.fantasia || '',
        nome_fantasia: data.fantasia || '',
        inscricao_estadual: '',
        email: data.email || '',
        telefone: receitaWsPhone,
        ddd_telefone_1: receitaWsPhone,
        cep: data.cep ? formatCep(data.cep) : '',
        logradouro: data.logradouro || '',
        numero: data.numero || '',
        complemento: data.complemento || '',
        bairro: data.bairro || '',
        cidade: data.municipio || '',
        municipio: data.municipio || '',
        uf: data.uf || '',
        cnae: data.atividade_principal?.[0]?.text || '',
        data_inicio_atividade: data.abertura || '',
      }
    }
  } catch (err: any) {
    if (err.message && err.message !== 'Failed to fetch') {
      throw err
    }
  }

  throw new Error('Não foi possível localizar o CNPJ informado na Receita Federal.')
}

/**
 * Consulta CEP no ViaCEP
 */
export async function lookupCep(rawCep: string): Promise<ViaCepResponse> {
  const digits = cleanDigits(rawCep)
  if (digits.length !== 8) {
    throw new Error('Informe um CEP válido com 8 dígitos.')
  }

  const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
    headers: { Accept: 'application/json' },
  })

  if (!res.ok) {
    throw new Error('Erro ao consultar o serviço de CEP.')
  }

  const data: ViaCepResponse = await res.json()
  if (data.erro) {
    throw new Error('CEP não encontrado na base dos Correios.')
  }

  return data
}
