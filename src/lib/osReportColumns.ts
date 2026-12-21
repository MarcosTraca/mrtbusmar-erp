// [0.0.1368] Seletor de colunas dos relatórios — estado persistido em localStorage.
// Regras do usuário (Relatório de OS): ele ESCOLHE quais colunas saem na impressão
// e no PDF; padrão = todas marcadas (comportamento atual); a seleção fica guardada
// para a próxima visita. Cada relatório usa a sua própria chave.

const STORAGE_PREFIX = 'relatorio_colunas_'

/** IDs das colunas na ORDEM fixa da tabela (exibição do seletor e persistência). */
export const OS_REPORT_COLUMN_IDS = [
  'codigo_os',
  'ps',
  'oc',
  'data',
  'cliente',
  'status',
  'unidade',
  'retirada',
  'resp_retirada',
  'cpf',
  'placa',
  'total',
] as const

export type OsReportColumnId = (typeof OS_REPORT_COLUMN_IDS)[number]

export const OS_REPORT_COLUMN_LABELS: Record<OsReportColumnId, string> = {
  codigo_os: 'CÓDIGO OS',
  ps: 'PS (Nº DA PROPOSTA)',
  oc: 'OC',
  data: 'DATA',
  cliente: 'CLIENTE',
  status: 'STATUS',
  unidade: 'UNIDADE',
  retirada: 'RETIRADA',
  resp_retirada: 'RESP. RETIRADA',
  cpf: 'CPF',
  placa: 'PLACA',
  total: 'TOTAL (R$)',
}

const isOsReportColumnId = (v: unknown): v is OsReportColumnId =>
  typeof v === 'string' && (OS_REPORT_COLUMN_IDS as readonly string[]).includes(v)

/**
 * Lê a seleção salva (localStorage). Nada salvo / chave inválida ⇒ TODAS marcadas
 * (comportamento padrão). Sempre devolve ao menos uma coluna (a CÓDIGO OS nunca sai).
 */
export function loadOsReportColumnSelection(): Set<OsReportColumnId> {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + 'ordens_servico')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(isOsReportColumnId)
        // guarda: seleção vazia ou sem a coluna-chave volta ao padrão (todas)
        if (valid.length > 0 && valid.includes('codigo_os')) {
          return new Set(valid)
        }
      }
    }
  } catch {
    /* localStorage indisponível / JSON inválido: padrão */
  }
  return new Set(OS_REPORT_COLUMN_IDS)
}

/** Persiste a seleção (chamado a cada mudança no seletor). */
export function saveOsReportColumnSelection(sel: Set<OsReportColumnId>): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + 'ordens_servico', JSON.stringify(Array.from(sel)))
  } catch {
    /* localStorage indisponível: segue sem persistir */
  }
}
