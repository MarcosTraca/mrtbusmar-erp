// [0.0.1369] Seletor de colunas do RELATÓRIO DE PROPOSTAS DE SERVIÇO — mesmo
// mecanismo do relatório de OS (osReportColumns.ts): estado persistido em
// localStorage com chave própria, padrão = todas marcadas, mínimo 1 coluna
// (a CÓDIGO PS é a coluna-chave e nunca sai) e seleção inválida volta ao padrão.

const STORAGE_KEY = 'relatorio_colunas_propostas_servico'

/** IDs das colunas na ORDEM fixa da tabela (exibição do seletor e persistência). */
export const PS_REPORT_COLUMN_IDS = [
  'codigo_ps',
  'oc',
  'data',
  'cliente',
  'vendedor',
  'status',
  'valor',
] as const

export type PsReportColumnId = (typeof PS_REPORT_COLUMN_IDS)[number]

export const PS_REPORT_COLUMN_LABELS: Record<PsReportColumnId, string> = {
  codigo_ps: 'CÓDIGO PS',
  oc: 'OC',
  data: 'DATA',
  cliente: 'CLIENTE',
  vendedor: 'VENDEDOR',
  status: 'STATUS',
  valor: 'VALOR (R$)',
}

const isPsReportColumnId = (v: unknown): v is PsReportColumnId =>
  typeof v === 'string' && (PS_REPORT_COLUMN_IDS as readonly string[]).includes(v)

/**
 * Lê a seleção salva (localStorage). Nada salvo / chave inválida ⇒ TODAS marcadas
 * (comportamento padrão). Sempre devolve ao menos uma coluna (a CÓDIGO PS nunca sai).
 */
export function loadPsReportColumnSelection(): Set<PsReportColumnId> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(isPsReportColumnId)
        // guarda: seleção vazia ou sem a coluna-chave volta ao padrão (todas)
        if (valid.length > 0 && valid.includes('codigo_ps')) {
          return new Set(valid)
        }
      }
    }
  } catch {
    /* localStorage indisponível / JSON inválido: padrão */
  }
  return new Set(PS_REPORT_COLUMN_IDS)
}

/** Persiste a seleção (chamado a cada mudança no seletor). */
export function savePsReportColumnSelection(sel: Set<PsReportColumnId>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(sel)))
  } catch {
    /* localStorage indisponível: segue sem persistir */
  }
}
