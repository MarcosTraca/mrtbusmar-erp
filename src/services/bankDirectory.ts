/**
 * Catálogo interno de bancos brasileiros com códigos FEBRABAN e funções de validação Pix.
 */

export interface BrazilianBankOption {
  code: string
  name: string
  shortName?: string
  aliases?: string[]
}

/**
 * Tabela de principais bancos brasileiros (código FEBRABAN de 3 dígitos)
 */
export const BRAZILIAN_BANKS: BrazilianBankOption[] = [
  { code: '001', name: 'Banco do Brasil S.A.', shortName: 'Banco do Brasil', aliases: ['BB'] },
  { code: '237', name: 'Banco Bradesco S.A.', shortName: 'Bradesco' },
  { code: '341', name: 'Itaú Unibanco S.A.', shortName: 'Itaú', aliases: ['Itau'] },
  {
    code: '104',
    name: 'Caixa Econômica Federal',
    shortName: 'Caixa',
    aliases: ['CEF', 'Caixa Economica'],
  },
  { code: '033', name: 'Banco Santander (Brasil) S.A.', shortName: 'Santander' },
  { code: '260', name: 'Nu Pagamentos S.A. (Nubank)', shortName: 'Nubank', aliases: ['Nu'] },
  { code: '077', name: 'Banco Inter S.A.', shortName: 'Banco Inter', aliases: ['Inter'] },
  { code: '336', name: 'Banco C6 S.A.', shortName: 'C6 Bank', aliases: ['C6'] },
  { code: '748', name: 'Banco Cooperativo Sicredi S.A.', shortName: 'Sicredi' },
  { code: '756', name: 'Banco Cooperativo Sicoob S.A.', shortName: 'Sicoob', aliases: ['Bancoob'] },
  { code: '041', name: 'Banco do Estado do Rio Grande do Sul S.A.', shortName: 'Banrisul' },
  { code: '422', name: 'Banco Safra S.A.', shortName: 'Banco Safra', aliases: ['Safra'] },
  { code: '208', name: 'Banco BTG Pactual S.A.', shortName: 'BTG Pactual', aliases: ['BTG'] },
  { code: '212', name: 'Banco Original S.A.', shortName: 'Banco Original', aliases: ['Original'] },
  {
    code: '655',
    name: 'Banco Votorantim S.A.',
    shortName: 'Banco BV',
    aliases: ['BV', 'Votorantim'],
  },
  {
    code: '070',
    name: 'BRB - Banco de Brasília S.A.',
    shortName: 'Banco de Brasília',
    aliases: ['BRB'],
  },
  { code: '047', name: 'Banco do Estado de Sergipe S.A.', shortName: 'Banese' },
  { code: '021', name: 'BANESTES S.A. Banco do Estado do Espírito Santo', shortName: 'Banestes' },
  {
    code: '003',
    name: 'Banco da Amazônia S.A.',
    shortName: 'Basa',
    aliases: ['Banco da Amazonia'],
  },
  {
    code: '004',
    name: 'Banco do Nordeste do Brasil S.A.',
    shortName: 'Banco do Nordeste',
    aliases: ['BNB'],
  },
  { code: '290', name: 'PagBank PagSeguro', shortName: 'PagBank', aliases: ['PagSeguro'] },
  { code: '380', name: 'PicPay Serviços S.A.', shortName: 'PicPay' },
  { code: '323', name: 'Mercado Pago', shortName: 'Mercado Pago', aliases: ['Mercado Livre'] },
  { code: '637', name: 'Banco Sofisa S.A.', shortName: 'Banco Sofisa', aliases: ['Sofisa Direto'] },
  { code: '633', name: 'Banco Rendimento S.A.', shortName: 'Banco Rendimento' },
  { code: '745', name: 'Banco Citibank S.A.', shortName: 'Citibank', aliases: ['Citi'] },
  {
    code: '389',
    name: 'Banco Mercantil do Brasil S.A.',
    shortName: 'Banco Mercantil',
    aliases: ['Mercantil'],
  },
  { code: '623', name: 'Banco PAN S.A.', shortName: 'Banco PAN', aliases: ['PAN'] },
  { code: '654', name: 'Banco Digimais S.A.', shortName: 'Digimais', aliases: ['Banco Renner'] },
  { code: '136', name: 'Unicred Cooperativa', shortName: 'Unicred' },
  {
    code: '085',
    name: 'Cooperativa Central de Crédito Urbano - Ailos',
    shortName: 'Ailos',
    aliases: ['Cecred'],
  },
  { code: '084', name: 'Uniprime Norte do Paraná', shortName: 'Uniprime' },
  { code: '739', name: 'Banco Cetelem S.A.', shortName: 'Cetelem' },
  { code: '246', name: 'Banco ABC Brasil S.A.', shortName: 'ABC Brasil' },
  { code: '025', name: 'Banco Alfa S.A.', shortName: 'Banco Alfa', aliases: ['Alfa'] },
  { code: '218', name: 'Banco BS2 S.A.', shortName: 'Banco BS2', aliases: ['BS2'] },
  { code: '318', name: 'Banco BMG S.A.', shortName: 'Banco BMG', aliases: ['BMG'] },
  { code: '634', name: 'Banco Triângulo S.A.', shortName: 'Banco Tribanco', aliases: ['Tribanco'] },
  { code: '069', name: 'Banco Crefisa S.A.', shortName: 'Crefisa' },
  { code: '403', name: 'Cora Sociedade de Crédito Direto S.A.', shortName: 'Cora' },
  { code: '280', name: 'Avancard Instituição de Pagamento', shortName: 'Avancard' },
  {
    code: '332',
    name: 'Acesso Soluções de Pagamento S.A.',
    shortName: 'Bankly',
    aliases: ['Acesso'],
  },
  { code: '505', name: 'Banco Credit Suisse (Brasil) S.A.', shortName: 'Credit Suisse' },
]

/**
 * Remove acentos e normaliza para caixa baixa para buscas insensíveis a diacríticos
 */
export function normalizeBankSearch(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/**
 * Filtra bancos pelo termo digitado (nome, nome fantasia, código ou apelidos)
 */
export function searchBrazilianBanks(query: string, limit = 8): BrazilianBankOption[] {
  const q = normalizeBankSearch(query)
  if (!q) return []

  return BRAZILIAN_BANKS.filter((b) => {
    const codeMatch = b.code.startsWith(q)
    const nameMatch = normalizeBankSearch(b.name).includes(q)
    const shortMatch = b.shortName && normalizeBankSearch(b.shortName).includes(q)
    const aliasMatch = b.aliases && b.aliases.some((a) => normalizeBankSearch(a).includes(q))
    return codeMatch || nameMatch || shortMatch || aliasMatch
  }).slice(0, limit)
}

/**
 * Encontra o banco que mais combina com o nome (busca exata ou parcial)
 */
export function findBankByExactOrCloseName(name: string): BrazilianBankOption | null {
  const q = normalizeBankSearch(name)
  if (!q) return null

  // 1. Match exato com nome curto ou apelido
  const exact = BRAZILIAN_BANKS.find((b) => {
    if (b.shortName && normalizeBankSearch(b.shortName) === q) return true
    if (normalizeBankSearch(b.name) === q) return true
    if (b.aliases && b.aliases.some((a) => normalizeBankSearch(a) === q)) return true
    return false
  })
  if (exact) return exact

  // 2. Match que inicia pelo termo
  const starts = BRAZILIAN_BANKS.find((b) => {
    if (b.shortName && normalizeBankSearch(b.shortName).startsWith(q)) return true
    if (normalizeBankSearch(b.name).startsWith(q)) return true
    return false
  })
  if (starts) return starts

  return null
}

// ---------------------------------------------------------------------------
// Validações de Chave Pix (CPF, CNPJ, Telefone, E-mail, Aleatória)
// ---------------------------------------------------------------------------

/**
 * Validação algorítmica de CPF (11 dígitos com cálculo de DVs)
 */
export function isValidCpf(cpf: string): boolean {
  const digits = (cpf || '').replace(/\D/g, '')
  if (digits.length !== 11) return false

  // Rejeita sequências repetidas como 111.111.111-11
  if (/^(\d)\1{10}$/.test(digits)) return false

  // Primeiro dígito verificador
  let sum = 0
  for (let i = 0; i < 9; i++) {
    sum += parseInt(digits[i], 10) * (10 - i)
  }
  let rest = (sum * 10) % 11
  if (rest === 10 || rest === 11) rest = 0
  if (rest !== parseInt(digits[9], 10)) return false

  // Segundo dígito verificador
  sum = 0
  for (let i = 0; i < 10; i++) {
    sum += parseInt(digits[i], 10) * (11 - i)
  }
  rest = (sum * 10) % 11
  if (rest === 10 || rest === 11) rest = 0
  if (rest !== parseInt(digits[10], 10)) return false

  return true
}

/**
 * Validação algorítmica de CNPJ (14 dígitos com cálculo de DVs)
 */
export function isValidCnpj(cnpj: string): boolean {
  const digits = (cnpj || '').replace(/\D/g, '')
  if (digits.length !== 14) return false

  // Rejeita sequências repetidas
  if (/^(\d)\1{13}$/.test(digits)) return false

  // Primeiro dígito
  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  let sum = 0
  for (let i = 0; i < 12; i++) {
    sum += parseInt(digits[i], 10) * weights1[i]
  }
  let rest = sum % 11
  const dv1 = rest < 2 ? 0 : 11 - rest
  if (dv1 !== parseInt(digits[12], 10)) return false

  // Segundo dígito
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  sum = 0
  for (let i = 0; i < 13; i++) {
    sum += parseInt(digits[i], 10) * weights2[i]
  }
  rest = sum % 11
  const dv2 = rest < 2 ? 0 : 11 - rest
  if (dv2 !== parseInt(digits[13], 10)) return false

  return true
}

/**
 * Validação de Telefone Brasileiro (+55 DDD 8 ou 9 dígitos, total 10 ou 11 dígitos nacionais)
 * Aceita formatos:
 * - "+5521979930116"
 * - "(21) 97993-0116"
 * - "21979930116"
 * - "+55 (21) 97993-0116"
 */
export function isValidPhonePix(phone: string): boolean {
  const raw = (phone || '').trim()
  if (!raw) return false

  // Se inicia com +55, remove o 55
  let digits = raw.replace(/\D/g, '')
  if (raw.startsWith('+55')) {
    digits = digits.slice(2)
  } else if (digits.length === 12 || digits.length === 13) {
    if (digits.startsWith('55')) {
      digits = digits.slice(2)
    }
  }

  // Agora deve ter 10 dígitos (fixo: DDD + 8 dígitos) ou 11 dígitos (celular: DDD + 9 dígitos)
  if (digits.length !== 10 && digits.length !== 11) return false

  // DDD válido (11 a 99)
  const ddd = parseInt(digits.slice(0, 2), 10)
  if (ddd < 11 || ddd > 99) return false

  // Celular (11 dígitos): nono dígito precisa ser 9
  if (digits.length === 11 && digits[2] !== '9') return false

  return true
}

/**
 * Validação de E-mail padrão RFC 5322 simplificado
 */
export function isValidEmailPix(email: string): boolean {
  const trimmed = (email || '').trim()
  if (!trimmed) return false
  if (trimmed.length > 77) return false // limite Bacen Pix para e-mail
  const emailRegex =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/
  return emailRegex.test(trimmed)
}

/**
 * Validação de Chave Aleatória Pix (EVP - UUID v4 com ou sem hífens, 32 caracteres hexadecimais)
 * Formato padrão Bacen: 8-4-4-4-12 caracteres hex (36 no total com hífens ou 32 sem hífens).
 */
export function isValidRandomKeyPix(key: string): boolean {
  const trimmed = (key || '').trim()
  if (!trimmed) return false

  // Formato UUID com hífens (ex: 123e4567-e89b-12d3-a456-426614174000)
  const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/
  if (uuidRegex.test(trimmed)) return true

  // Formato UUID sem hífens (32 hex)
  const rawHexRegex = /^[0-9a-fA-F]{32}$/
  return rawHexRegex.test(trimmed)
}

export interface PixValidationResult {
  isValid: boolean
  errorMessage?: string
}

/**
 * Valida a chave Pix de acordo com o tipo selecionado.
 * Retorna se é válida e a mensagem de erro específica caso inválida.
 * Chave vazia é considerada válida se o campo for opcional (não preenchido).
 */
export function validatePixKey(
  type: 'CPF' | 'CNPJ' | 'Telefone' | 'E-mail' | 'Aleatória',
  value: string,
): PixValidationResult {
  const val = (value || '').trim()
  if (!val) {
    return { isValid: true }
  }

  switch (type) {
    case 'CPF': {
      if (!isValidCpf(val)) {
        return {
          isValid: false,
          errorMessage: 'CPF inválido: deve conter 11 dígitos com dígitos verificadores válidos.',
        }
      }
      return { isValid: true }
    }
    case 'CNPJ': {
      if (!isValidCnpj(val)) {
        return {
          isValid: false,
          errorMessage: 'CNPJ inválido: deve conter 14 dígitos com dígitos verificadores válidos.',
        }
      }
      return { isValid: true }
    }
    case 'Telefone': {
      if (!isValidPhonePix(val)) {
        return {
          isValid: false,
          errorMessage:
            'Telefone inválido: informe DDD + número (10 ou 11 dígitos, ex: (21) 97993-0116 ou +5521979930116).',
        }
      }
      return { isValid: true }
    }
    case 'E-mail': {
      if (!isValidEmailPix(val)) {
        return {
          isValid: false,
          errorMessage:
            'E-mail inválido: informe um endereço de e-mail válido (ex: financeiro@mrtbusmar.com.br).',
        }
      }
      return { isValid: true }
    }
    case 'Aleatória': {
      if (!isValidRandomKeyPix(val)) {
        return {
          isValid: false,
          errorMessage:
            'Chave aleatória inválida: deve ser um UUID de 32 caracteres hexadecimais (ex: 123e4567-e89b-12d3-a456-426614174000).',
        }
      }
      return { isValid: true }
    }
    default:
      return { isValid: true }
  }
}
