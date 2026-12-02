/**
 * [0.0.1087] COMISSÃO POR AVALIAÇÃO — seção reutilizável
 * Renderiza a tabela de valores editável por nota (persistida em app_config) e
 * os totais por vendedor no período. Usada em:
 *  - RH – Colaboradores, aba COMISSÃO (Vendedores.tsx)
 *  - Financeiro – Colaboradores (Financeiro.tsx, aba "Colaboradores")
 * Cálculo: notas 4-5 pagam o valor configurado; notas 1-3 descontam (o usuário
 * define o valor de cada nota, inclusive negativo).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Star, Loader2, Save, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { useToast } from '@/hooks/use-toast'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import {
  DEFAULT_EVALUATION_COMMISSION,
  aggregateBySeller,
  filterEvalsByDateRange,
  getEvaluationCommissionConfig,
  listEvaluationRecords,
  normalizeEvaluationCommissionConfig,
  saveEvaluationCommissionConfig,
  type EvaluationCommissionConfig,
  type EvaluationRecord,
  type SellerEvaluationTotals,
} from '@/services/evaluationCommission'

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const fmtDia = (raw: string) => {
  const d = new Date(raw)
  if (isNaN(d.getTime())) return raw?.slice(0, 10) || '—'
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

const STAR_FIELDS: Array<{ key: keyof EvaluationCommissionConfig; label: string; hint: string }> = [
  { key: 'valor5', label: '5 ESTRELAS', hint: 'paga por avaliação' },
  { key: 'valor4', label: '4 ESTRELAS', hint: 'paga por avaliação' },
  { key: 'valor3', label: '3 ESTRELAS', hint: 'desconta se negativo' },
  { key: 'valor2', label: '2 ESTRELAS', hint: 'desconta se negativo' },
  { key: 'valor1', label: '1 ESTRELA', hint: 'desconta se negativo' },
]

interface Props {
  /** Título do cabeçalho azul da seção. */
  title?: string
  /** default 'mes' = mês corrente; 'todos' = todo o histórico. */
  defaultPeriod?: 'mes' | 'todos'
  compact?: boolean
  /**
   * [0.0.1094] A tela hospedeira recebe o salvamento próprio da seção: o botão
   * SALVAR da ficha (Vendedores) chama este handle junto com os dados da ficha,
   * então gravar a ficha NÃO perde mais os valores da comissão.
   */
  registerSaveHandle?: (fn: (() => Promise<void>) | null) => void
}

const ComissaoPorAvaliacaoSection: React.FC<Props> = ({
  title = 'COMISSÃO POR AVALIAÇÃO',
  defaultPeriod = 'mes',
  compact = false,
  registerSaveHandle,
}) => {
  const { toast } = useToast()
  // [0.0.1097] Cargas INDEPENDENTES com estados separados: a config (rápida,
  // linha única) libera a tabela de valores e os botões na hora; a lista de
  // avaliações (lenta — getFullList em service_proposals) só trava o quadro
  // TOTAL POR VENDEDOR, com mini-spinner próprio.
  const [loadingConfig, setLoadingConfig] = useState(true)
  const [loadingEvals, setLoadingEvals] = useState(true)
  const [configError, setConfigError] = useState(false)
  const [saving, setSaving] = useState(false)
  // [0.0.1097] Espelha o fim da carga da config para o handleSave registrado
  // (a ficha chama via registerSaveHandle): evita gravar o PADRÃO por cima dos
  // valores reais do banco quando o SALVAR da ficha dispara antes da carga.
  const cfgReadyRef = useRef(false)
  const [cfg, setCfg] = useState<EvaluationCommissionConfig>(DEFAULT_EVALUATION_COMMISSION)
  // [0.0.1093] Assinatura do que está GRAVADO no banco — base do aviso de
  // alterações pendentes (o usuário confundia o SALVAR da ficha com o da seção).
  const [savedSig, setSavedSig] = useState('')
  const [evals, setEvals] = useState<EvaluationRecord[]>([])
  // [0.0.1091] Texto cru digitado por campo, enquanto digita — permite "-" e
  // vírgula sem o input descartar o sinal (type=number devolve "" para "-").
  const [rawValues, setRawValues] = useState<Record<string, string>>({})
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)

  const periodos: Record<string, { start: string; end: string }> = {
    mes: (() => {
      const n = new Date()
      return {
        start: `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-01`,
        end: `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(new Date(n.getFullYear(), n.getMonth() + 1, 0)).padStart(2, '0')}`,
      }
    })(),
    todos: { start: '', end: '' },
  }

  const sigOf = (c: EvaluationCommissionConfig) =>
    [c.valor5, c.valor4, c.valor3, c.valor2, c.valor1, c.descontarNegativas].join('|')

  // [0.0.1096] Configuração e avaliações são cargas INDEPENDENTES: antes, um
  // Promise.all único fazia qualquer falha (ou a lentidão da lista de
  // avaliações) rejeitar TUDO — o catch deixava a caixa de valores no padrão
  // mesmo com a linha setting_key='default' gravada no banco. Agora a config
  // é lida primeiro e sozinha: se ela existir, os campos SEMPRE a refletem;
  // falha na lista de avaliações não apaga o que foi gravado.
  const load = useCallback(async () => {
    setLoadingConfig(true)
    setLoadingEvals(true)
    // 1) Configuração: valor ausente = padrão; valor gravado = SEMPRE exibido.
    // [0.0.1098] A blindagem do SALVAR (cfgReadyRef) agora só abre quando a
    // carga BEM-SUCEDIDA aplicou os valores ao estado — falha de rede/coleção
    // deixa o SALVAR desabilitado com aviso vermelho persistente (e botão
    // TENTAR NOVAMENTE), nunca "sucesso" silencioso mostrando o padrão pronto
    // para ser gravado por cima dos valores reais do banco.
    try {
      const loadedCfg = await getEvaluationCommissionConfig()
      setCfg(loadedCfg)
      setSavedSig(sigOf(loadedCfg))
      setRawValues({}) // [0.0.1091] recarrega limpa texto pendente de digitação
      setConfigError(false)
      cfgReadyRef.current = true
      setLoadingConfig(false)
    } catch (err) {
      console.warn('Erro ao carregar configuração da comissão por avaliação:', err)
      setConfigError(true)
      cfgReadyRef.current = false
      setLoadingConfig(false)
      toast({
        title: 'Erro ao carregar a configuração de valores',
        description: 'A comissão por avaliação está exibindo os valores padrão.',
        variant: 'destructive',
      })
    }
    // 2) Avaliações + período: falha aqui não derruba mais a configuração.
    try {
      const records = await listEvaluationRecords()
      setEvals(records)
      const p = periodos[defaultPeriod] || periodos.todos
      setStartDate(p.start)
      setEndDate(p.end)
    } catch (err) {
      console.warn('Erro ao carregar as avaliações:', err)
      const p = periodos[defaultPeriod] || periodos.todos
      setStartDate(p.start)
      setEndDate(p.end)
    } finally {
      setLoadingEvals(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultPeriod])

  useEffect(() => {
    load()
  }, [load])

  const periodEvals = useMemo(
    () => filterEvalsByDateRange(evals, startDate, endDate),
    [evals, startDate, endDate],
  )

  const totals = useMemo<SellerEvaluationTotals[]>(() => {
    const visiveis = periodEvals
    if (!visiveis.length) return []
    const t = aggregateBySeller(visiveis, cfg)
    return t
  }, [periodEvals, cfg])

  const grandTotal = useMemo(() => totals.reduce((acc, t) => acc + t.total, 0), [totals])

  // [0.0.1093] "Sujo" = config difere do que o banco gravou OU há texto de
  // digitação pendente. O aviso amarelo deixa claro que o SALVAR da FICHA do
  // topo NÃO grava estes valores — só o botão da própria seção grava.
  const pendingRaw = Object.keys(rawValues).length > 0
  const dirty = savedSig !== '' ? sigOf(cfg) !== savedSig || pendingRaw : pendingRaw

  const handleSave = async () => {
    // [0.0.1097/0.0.1098] Blindagem: grava SOMENTE com a carga BEM-SUCEDIDA
    // aplicada ao estado — com a config ainda carregando, ou com erro de carga
    // (campos mostrando o padrão), sai sem gravar nada. A ficha
    // (registerSaveHandle) pode chamar isto antes da carga: sai sem gravar.
    // loadingConfig no closure é o mais recente — o efeito do registro roda a
    // cada render — e o ref cobre hospedeiros que memorizem o setter.
    if (loadingConfig || !cfgReadyRef.current || configError) return
    setSaving(true)
    try {
      // [0.0.1092] Grava e RELÊ do banco: o toast só confirma o que o banco
      // devolveu (mata "salvou" fantasma quando a escrita não persiste).
      const saved = await saveEvaluationCommissionConfig(normalizeEvaluationCommissionConfig(cfg))
      setCfg(saved)
      setSavedSig(sigOf(saved))
      setRawValues({})
      toast({
        title: 'Comissão por avaliação salva',
        description: `Valores gravados no banco de dados: 5★ ${saved.valor5} · 4★ ${saved.valor4} · 3★ ${saved.valor3} · 2★ ${saved.valor2} · 1★ ${saved.valor1}.`,
      })
    } catch (err) {
      console.warn('Erro ao salvar valores da comissão por avaliação:', err)
      toast({
        title: 'Erro ao salvar',
        description: 'Não foi possível gravar os valores da comissão por avaliação.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // [0.0.1094] Registra o salvamento próprio da seção: a tela hospedeira
  // (ex.: ficha do colaborador em Vendedores.tsx) chama este handle ao salvar.
  useEffect(() => {
    if (!registerSaveHandle) return
    registerSaveHandle(handleSave)
    return () => registerSaveHandle(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registerSaveHandle, handleSave])

  // [0.0.1091] Aceita "-" durante a digitação e vírgula OU ponto decimal.
  // Só converte quando o texto é um número completo; "" ou "-" ficam pendentes.
  const parseValor = (raw: string): number | null => {
    const t = raw.trim().replace(/\s/g, '')
    if (t === '' || t === '-' || t === ',' || t === '-,' || t === '.') return null
    const normalized = t.replace(',', '.')
    const n = Number(normalized)
    return isFinite(n) ? n : null
  }

  const setValor = (key: keyof EvaluationCommissionConfig, raw: string) => {
    setRawValues((prev) => ({ ...prev, [key]: raw }))
    const n = parseValor(raw)
    if (n !== null) setCfg((prev) => ({ ...prev, [key]: n }))
  }

  const handleReset = () => {
    setCfg(DEFAULT_EVALUATION_COMMISSION)
    setRawValues({})
  }

  return (
    <div
      className={`rounded-2xl overflow-hidden border border-[#D6E3EE] dark:border-[#334155] bg-white dark:bg-[#1A2018] shadow-xs ${
        compact ? '' : 'space-y-0'
      }`}
    >
      {/* Cabeçalho azul institucional */}
      <div className="px-3 py-2.5 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-white">
          <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
          <span className="text-xs font-bold uppercase tracking-wide">{title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-8 w-36 text-[11px] rounded-lg bg-white/95 text-[#154C6D] border-white/40 font-semibold"
            aria-label="Data inicial das avaliações"
          />
          <span className="text-white/80 text-xs font-bold">até</span>
          <Input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-8 w-36 text-[11px] rounded-lg bg-white/95 text-[#154C6D] border-white/40 font-semibold"
            aria-label="Data final das avaliações"
          />
        </div>
      </div>

      {/* [0.0.1092] Prova de gravação: mostra o que o banco realmente tem. Se
          persistir como padrão após um SALVAR, o usuário vê updated/updated_by. */}
      {!loadingConfig && cfg.updated && (
        <div className="px-3 py-1.5 bg-[#F0F7F0] dark:bg-[#15241F] text-[10px] uppercase text-[#5A6D80] dark:text-[#94A3B8] border-b border-[#D6E3EE] dark:border-[#334155]">
          Valores gravados no banco
          {cfg.updated_by ? ` por ${cfg.updated_by}` : ''} em {fmtDia(cfg.updated)}
        </div>
      )}
      {dirty && !loadingConfig && (
        <div className="px-3 py-1.5 bg-[#FEF3C7] dark:bg-[#3A2E10] text-[10px] font-bold uppercase text-[#92400E] dark:text-[#FCD34D] border-b border-[#FCD34D]/60 flex flex-wrap items-center gap-x-2">
          <span className="text-[9px]">⚠</span>
          <span>
            Alterações ainda não gravadas — o botão SALVAR DA FICHA não grava estes valores.
          </span>
        </div>
      )}
      {loadingConfig ? (
        <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#5A6D80] dark:text-[#94A3B8]">
          <Loader2 className="h-4 w-4 animate-spin" /> CARREGANDO VALORES...
        </div>
      ) : configError ? (
        /* [0.0.1098] Falha na carga: estado VISÍVEL e PERSISTENTE — os campos
            mostram o padrão, mas o usuário é avisado de que NÃO são os valores
            gravados, e o SALVAR fica bloqueado (cfgReadyRef=false). */
        <div className="p-4 flex flex-col items-center gap-3 text-center">
          <p className="text-xs font-bold uppercase text-[#B91C1C] dark:text-[#FCA5A5]">
            Não foi possível carregar os valores gravados no banco.
          </p>
          <p className="text-[11px] text-[#5A6D80] dark:text-[#94A3B8] max-w-md">
            Os números exibidos são apenas o padrão do sistema — NÃO SALVE agora para não
            sobrescrever a configuração real. Verifique a conexão e tente novamente.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => load()}
            className="h-8 text-[11px] rounded-lg uppercase font-bold"
            aria-label="Tentar carregar os valores novamente"
          >
            <Loader2 className="h-3.5 w-3.5" /> Tentar novamente
          </Button>
        </div>
      ) : (
        <div className="p-3 space-y-3">
          {/* Tabela de valores editável por nota */}
          <div className="rounded-xl border border-[#D6E3EE] dark:border-[#334155] overflow-hidden">
            <div className="px-3 py-2 bg-[#EBF3F8] dark:bg-[#1E3A52] text-[10px] font-bold uppercase text-[#2070A0] dark:text-[#6DB8E8] border-b border-[#D6E3EE] dark:border-[#334155]">
              VALOR POR NOTA (R$) — definido por você
            </div>
            <div className="p-3 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {STAR_FIELDS.map(({ key, label, hint }) => (
                <div key={key} className="space-y-1">
                  <Label
                    htmlFor={`cfg-${key}`}
                    className="text-[10px] font-bold text-[#5A6D80] dark:text-[#94A3B8] uppercase flex items-center gap-1"
                  >
                    <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" /> {label}
                  </Label>
                  <Input
                    id={`cfg-${key}`}
                    type="text"
                    value={rawValues[key] ?? String(cfg[key])}
                    onChange={(e) => setValor(key, e.target.value)}
                    className="h-9 text-sm font-mono font-semibold rounded-lg"
                    inputMode="decimal"
                    aria-label={label}
                  />
                  <p className="text-[9px] text-[#8A9AA8] dark:text-[#64748B] uppercase">{hint}</p>
                </div>
              ))}
            </div>
            <div className="px-3 pb-3 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="descontar-negativas"
                  checked={cfg.descontarNegativas}
                  onCheckedChange={(v) =>
                    setCfg((prev) => ({ ...prev, descontarNegativas: v === true }))
                  }
                />
                <Label
                  htmlFor="descontar-negativas"
                  className="text-[11px] font-semibold text-[#1B2A38] dark:text-[#E2E8F0] cursor-pointer uppercase"
                >
                  Avaliação negativa (1–3★) desconta
                </Label>
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleReset}
                  className="h-8 text-[11px] rounded-lg uppercase font-bold"
                  aria-label="Restaurar valores padrão"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Padrão
                </Button>
                <Button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className={`${HEADER_BTN_CLASS} ${dirty ? 'motion-safe:animate-pulse' : ''}`}
                  style={HEADER_BTN_STYLE}
                  aria-label="Salvar valores da comissão por avaliação"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span className="text-white">SALVAR VALORES</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Totais por vendedor */}
          <div className="rounded-xl border border-[#D6E3EE] dark:border-[#334155] overflow-hidden">
            <div className="px-3 py-2 bg-[#EBF3F8] dark:bg-[#1E3A52] flex flex-wrap items-center justify-between gap-2 border-b border-[#D6E3EE] dark:border-[#334155]">
              <span className="text-[10px] font-bold uppercase text-[#2070A0] dark:text-[#6DB8E8]">
                TOTAL POR VENDEDOR — {periodEvals.length} avaliação(ões) no período
              </span>
              <span className="text-xs font-bold uppercase text-[#1B2A38] dark:text-[#E2E8F0]">
                Total geral:{' '}
                <span className="text-[#2070A0] dark:text-[#6DB8E8]">{brl(grandTotal)}</span>
              </span>
            </div>
            {loadingEvals ? (
              <div
                className="flex items-center justify-center gap-2 py-8 text-xs text-[#5A6D80] dark:text-[#94A3B8]"
                role="status"
              >
                <Loader2 className="h-4 w-4 animate-spin" /> CARREGANDO AVALIAÇÕES...
              </div>
            ) : totals.length === 0 ? (
              <p className="px-3 py-8 text-center text-xs text-[#5A6D80] dark:text-[#94A3B8] uppercase">
                Nenhuma avaliação registrada no período.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-[10px] uppercase text-[#5A6D80] dark:text-[#94A3B8] border-b border-[#D6E3EE] dark:border-[#334155]">
                      <th className="px-3 py-2">Vendedor</th>
                      <th className="px-2 py-2 text-center">5★</th>
                      <th className="px-2 py-2 text-center">4★</th>
                      <th className="px-2 py-2 text-center">3★</th>
                      <th className="px-2 py-2 text-center">2★</th>
                      <th className="px-2 py-2 text-center">1★</th>
                      <th className="px-3 py-2 text-right">Comissão</th>
                      <th className="px-3 py-2 w-8" aria-hidden />
                    </tr>
                  </thead>
                  <tbody>
                    {totals.map((t) => (
                      <React.Fragment key={t.seller}>
                        <tr className="border-b border-[#E2E8F0] dark:border-[#334155] hover:bg-[#F8FAFC] dark:hover:bg-[#141E2B]">
                          <td className="px-3 py-2 font-semibold text-[#1B2A38] dark:text-[#E2E8F0]">
                            {t.seller}
                          </td>
                          {[t.count5, t.count4, t.count3, t.count2, t.count1].map((c, i) => (
                            <td
                              key={i}
                              className="px-2 py-2 text-center text-[#5A6D80] dark:text-[#94A3B8]"
                            >
                              {c > 0 ? c : '–'}
                            </td>
                          ))}
                          <td
                            className={`px-3 py-2 text-right font-bold ${
                              t.total < 0
                                ? 'text-[#B85D19] dark:text-[#FFAB91]'
                                : 'text-[#2E7D32] dark:text-[#A5D6A7]'
                            }`}
                          >
                            {brl(t.total)}
                          </td>
                          <td className="px-2 py-2">
                            <button
                              type="button"
                              onClick={() => setExpanded(expanded === t.seller ? null : t.seller)}
                              className="text-[10px] font-bold uppercase text-[#2070A0] dark:text-[#6DB8E8] hover:underline"
                              aria-expanded={expanded === t.seller}
                              aria-label={`Detalhar avaliações de ${t.seller}`}
                            >
                              {expanded === t.seller ? 'FECHAR' : 'DETALHES'}
                            </button>
                          </td>
                        </tr>
                        {expanded === t.seller && (
                          <tr className="border-b border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#141E2B]">
                            <td colSpan={8} className="px-4 py-2">
                              <ul className="space-y-1.5">
                                {t.details.map((d) => (
                                  <li
                                    key={d.id}
                                    className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]"
                                  >
                                    <span className="font-semibold text-[#2070A0] dark:text-[#6DB8E8] w-20 shrink-0">
                                      {fmtDia(d.dateRaw)}
                                    </span>
                                    <span className="font-semibold text-[#1B2A38] dark:text-[#E2E8F0] min-w-32 flex-1">
                                      {d.clientName}
                                      {d.proposalNumber && (
                                        <span className="text-[#5A6D80] dark:text-[#94A3B8] font-normal">
                                          {' '}
                                          · PS {d.proposalNumber}
                                        </span>
                                      )}
                                    </span>
                                    <span className="font-bold text-[#F59E0B]">{d.rating}★</span>
                                    <span
                                      className={`font-bold w-16 text-right ${
                                        d.value < 0
                                          ? 'text-[#B85D19] dark:text-[#FFAB91]'
                                          : 'text-[#2E7D32] dark:text-[#A5D6A7]'
                                      }`}
                                    >
                                      {brl(d.value)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <p className="text-[10px] text-[#8A9AA8] dark:text-[#64748B] uppercase leading-relaxed">
            Notas 4–5 pagam o valor configurado; notas 1–3 descontam quando marcado. Fonte:
            avaliações registradas nas PS (campo responsible da proposta).
          </p>
        </div>
      )}
    </div>
  )
}

export default ComissaoPorAvaliacaoSection
