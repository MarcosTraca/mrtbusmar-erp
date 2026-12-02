/**
 * [0.0.1084] RELATÓRIO DE AVALIAÇÃO POR ATENDIMENTO
 * Ranking de vendedores pela nota em estrelas (1 a 5) que os clientes dão na
 * PS pública. Fonte dos dados: campos rating / rating_comment / rating_date da
 * própria PS (nenhuma coleção nova) — o vendedor é o campo responsible.
 * Comentários das avaliações podem ser ligados/desligados (tela e impressão).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import type { ServiceProposalModel } from '@/services/serviceProposals'
import { ReportFilterBar, type PeriodPreset } from '@/components/ReportFilterBar'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Star, Trophy, Printer, FileText, Loader2, MessageSquare } from 'lucide-react'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { useToast } from '@/hooks/use-toast'
import { exportFilteredListToPdf } from '@/lib/listPdfExport'
import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'

interface EvaluationRow {
  id: string
  seller: string
  clientName: string
  proposalNumber: string
  rating: number
  comment: string
  dateRaw: string
}

interface SellerStat {
  seller: string
  total: number
  avg: number
}

const esc = (s: string) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

/** Converte ISO/UTC em DD/MM/AAAA (padrão das demais folhas). */
function formatDia(raw: string): string {
  const s = String(raw || '')
  if (!s) return '—'
  const d = new Date(s)
  if (isNaN(d.getTime())) return s.slice(0, 10).split('-').reverse().join('/')
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

function computePresetRange(preset: PeriodPreset): { start: string; end: string } {
  const now = new Date()
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  if (preset === 'hoje') return { start: iso(now), end: iso(now) }
  if (preset === 'ontem') {
    const y = new Date(now)
    y.setDate(y.getDate() - 1)
    return { start: iso(y), end: iso(y) }
  }
  if (preset === 'semana') {
    const s = new Date(now)
    s.setDate(s.getDate() - 6)
    return { start: iso(s), end: iso(now) }
  }
  if (preset === 'mes') {
    return { start: iso(new Date(now.getFullYear(), now.getMonth(), 1)), end: iso(now) }
  }
  if (preset === 'ano') {
    return { start: `${now.getFullYear()}-01-01`, end: iso(now) }
  }
  return { start: '', end: '' }
}

/** Estrelas visuais cheias/meias/vazias (1 a 5). */
const Stars: React.FC<{ value: number; className?: string }> = ({
  value,
  className = 'h-4 w-4',
}) => (
  <span
    className="inline-flex items-center gap-0.5"
    role="img"
    aria-label={`${value.toFixed(2).replace('.', ',')} de 5 estrelas`}
  >
    {[1, 2, 3, 4, 5].map((i) => {
      const fill = Math.max(0, Math.min(1, value - (i - 1)))
      return (
        <span key={i} className="relative inline-block leading-none">
          <Star className={`${className} text-slate-300 dark:text-slate-600`} />
          <span
            className="absolute inset-y-0 left-0 overflow-hidden"
            style={{ width: `${fill * 100}%` }}
          >
            <Star className={`${className} text-[#F59E0B] fill-[#F59E0B]`} />
          </span>
        </span>
      )
    })}
  </span>
)

const RelatorioAvaliacaoAtendimento: React.FC = () => {
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [allEvals, setAllEvals] = useState<EvaluationRow[]>([])
  const [preset, setPreset] = useState<PeriodPreset>('todos')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [sellerFilter, setSellerFilter] = useState('TODOS')
  const [includeComments, setIncludeComments] = useState(true)

  const loadEvals = useCallback(async () => {
    setLoading(true)
    try {
      const records = await pb.collection('service_proposals').getFullList<ServiceProposalModel>({
        filter: 'rating > 0',
        sort: '-rating_date',
        expand: 'client',
      })
      const rows: EvaluationRow[] = records.map((r) => ({
        id: r.id,
        seller:
          (r.responsible || r.order_responsible || '').trim().toUpperCase() || 'SEM RESPONSÁVEL',
        clientName: r.expand?.client?.name || '—',
        proposalNumber: r.number ? String(r.number) : '',
        rating: Math.max(1, Math.min(5, Number(r.rating) || 0)),
        comment: (r.rating_comment || '').trim(),
        dateRaw: r.rating_date || '',
      }))
      setAllEvals(rows)
    } catch (err) {
      console.warn('Erro ao carregar avaliações:', err)
      toast({
        title: 'Erro ao carregar avaliações',
        description: 'Não foi possível buscar as avaliações registradas nas propostas.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadEvals()
  }, [loadEvals])

  // Período (data da avaliação) + vendedor
  const evals = useMemo(() => {
    const range = computePresetRange(preset)
    const start = preset === 'personalizado' ? startDate : range.start
    const end = preset === 'personalizado' ? endDate : range.end
    return allEvals.filter((e) => {
      const dia = (e.dateRaw || '').slice(0, 10)
      if (start && (!dia || dia < start)) return false
      if (end && (!dia || dia > end)) return false
      if (sellerFilter && sellerFilter !== 'TODOS' && e.seller !== sellerFilter) return false
      return true
    })
  }, [allEvals, preset, startDate, endDate, sellerFilter])

  const sellers = useMemo(
    () => Array.from(new Set(allEvals.map((e) => e.seller))).sort((a, b) => a.localeCompare(b)),
    [allEvals],
  )

  // Ranking: melhor média primeiro; empate = mais avaliações
  const ranking = useMemo<SellerStat[]>(() => {
    const map = new Map<string, { sum: number; total: number }>()
    for (const e of evals) {
      const cur = map.get(e.seller) || { sum: 0, total: 0 }
      cur.sum += e.rating
      cur.total += 1
      map.set(e.seller, cur)
    }
    return Array.from(map.entries())
      .map(([seller, v]) => ({ seller, total: v.total, avg: v.total > 0 ? v.sum / v.total : 0 }))
      .sort((a, b) => b.avg - a.avg || b.total - a.total || a.seller.localeCompare(b.seller))
  }, [evals])

  const best = ranking.length > 0 ? ranking[0] : null

  const bySeller = useMemo(() => {
    const map = new Map<string, EvaluationRow[]>()
    for (const e of evals) {
      const list = map.get(e.seller) || []
      list.push(e)
      map.set(e.seller, list)
    }
    return map
  }, [evals])

  const subtitle = useMemo(() => {
    const parts: string[] = []
    if (startDate) parts.push(`DE ${startDate.split('-').reverse().join('/')}`)
    if (endDate) parts.push(`ATÉ ${endDate.split('-').reverse().join('/')}`)
    if (sellerFilter && sellerFilter !== 'TODOS') parts.push(`VENDEDOR: ${sellerFilter}`)
    parts.push(includeComments ? 'COM COMENTÁRIOS' : 'SEM COMENTÁRIOS')
    return parts.join('  ·  ')
  }, [startDate, endDate, sellerFilter, includeComments])

  /** Impressão A4 no padrão das folhas do sistema (cabeçalho azul #2070A0). */
  const handlePrint = useCallback(async () => {
    let logoSrc: string | null = null
    let legalName = 'MRT BUSMAR'
    try {
      const profile = await getCompanyProfile()
      logoSrc = getCompanyLogoUrl(profile)
      legalName = (profile?.legal_name || 'MRT BUSMAR').toUpperCase()
    } catch {
      logoSrc = null
    }

    const starsTxt = (v: number) =>
      `<span class="str">${'★'.repeat(Math.floor(v))}${v % 1 >= 0.5 ? '⯪' : ''}${'☆'.repeat(5 - Math.floor(v) - (v % 1 >= 0.5 ? 1 : 0))}</span>`

    const rankingRows = ranking
      .map(
        (r, i) => `<tr class="${i % 2 === 1 ? 'zebra' : ''}">
          <td>${i + 1}º</td>
          <td><b>${esc(r.seller)}</b>${i === 0 ? ' <span class="tag">MELHOR AVALIADO</span>' : ''}</td>
          <td>${starsTxt(r.avg)} <b>${r.avg.toFixed(2).replace('.', ',')}</b></td>
          <td>${r.total}</td>
        </tr>`,
      )
      .join('')

    const detailBlocks = Array.from(bySeller.entries())
      .map(([seller, list]) => {
        const avg = list.reduce((a, e) => a + e.rating, 0) / (list.length || 1)
        const rows = list
          .map(
            (e) => `<tr class="zebra-on">
              <td>${esc(formatDia(e.dateRaw))}</td>
              <td>${esc(e.clientName)}</td>
              <td>${esc(e.proposalNumber)}</td>
              <td>${starsTxt(e.rating)} <b>${e.rating}</b></td>
              ${includeComments ? `<td class="cmt">${esc(e.comment) || '—'}</td>` : ''}
            </tr>`,
          )
          .join('')
        return `<h3>${esc(seller)} — ${starsTxt(avg)} média ${avg.toFixed(2).replace('.', ',')} · ${list.length} avaliação(ões)</h3>
          <table>
            <thead><tr><th>DATA</th><th>CLIENTE</th><th>PROPOSTA</th><th>NOTA</th>${includeComments ? '<th>COMENTÁRIO</th>' : ''}</tr></thead>
            <tbody>${rows}</tbody>
          </table>`
      })
      .join('<div class="sep"></div>')

    const win = window.open('', '_blank', 'width=1200,height=800')
    if (!win) return
    win.document.write(`<!DOCTYPE html>
<html lang="pt-BR" translate="no">
<head><meta charset="utf-8" /><title>Relatório de Avaliação por Atendimento</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #1B2A38; margin: 0; }
  .head { background: #2070A0; color: #fff; padding: 10px 14px; display: flex; align-items: center; gap: 12px; }
  .head img { max-height: 42px; max-width: 130px; object-fit: contain; }
  .head h1 { font-size: 14px; margin: 0; text-transform: uppercase; }
  .head h2 { font-size: 11px; margin: 2px 0 0; text-transform: uppercase; opacity: 0.9; }
  .head .meta { font-size: 9px; opacity: 0.85; margin-top: 2px; }
  h3 { font-size: 11px; color: #2070A0; text-transform: uppercase; margin: 14px 0 4px; border-bottom: 1.5px solid #2070A0; padding-bottom: 3px; }
  table { width: 100%; border-collapse: collapse; font-size: 9.5px; margin-bottom: 4px; }
  th { background: #2070A0; color: #fff; border: 1px solid #1B5A80; padding: 4px 6px; font-size: 9px; text-transform: uppercase; text-align: left; }
  td { border: 1px solid #D6E3EE; padding: 4px 6px; vertical-align: top; }
  tr.zebra td { background: #F1F7FB; }
  td.cmt { color: #33475B; }
  .str { color: #F59E0B; letter-spacing: 1px; }
  .tag { background: #2070A0; color: #fff; font-size: 7.5px; padding: 1px 6px; border-radius: 8px; margin-left: 4px; text-transform: uppercase; }
  .sep { border-top: 1px dashed #B9CFE0; margin: 10px 0; }
  .empty { font-size: 11px; color: #5A6D80; padding: 16px 0; text-align: center; }
</style></head>
<body>
  <div class="head">
    ${logoSrc ? `<img src="${esc(logoSrc)}" alt="Logo" />` : ''}
    <div>
      <h1>${esc(legalName)}</h1>
      <h2>Relatório de Avaliação por Atendimento</h2>
      <div class="meta">${esc(subtitle)} &nbsp;·&nbsp; EMITIDO EM ${formatDia(new Date().toISOString())}</div>
    </div>
  </div>
  <h3>RANKING DE VENDEDORES</h3>
  ${ranking.length ? `<table><thead><tr><th style="width:8%">POSIÇÃO</th><th>VENDEDOR</th><th style="width:32%">MÉDIA (ESTRELAS)</th><th style="width:14%">AVALIAÇÕES</th></tr></thead><tbody>${rankingRows}</tbody></table>` : '<div class="empty">NENHUMA AVALIAÇÃO REGISTRADA NO PERÍODO</div>'}
  ${detailBlocks}
</body></html>`)
    win.document.close()
    win.focus()
    const images = Array.from(win.document.images)
    let printed = false
    const doPrint = () => {
      if (printed) return
      printed = true
      try {
        win.focus()
        win.print()
      } catch {
        /* janela fechada pelo usuário */
      }
    }
    if (images.length === 0) {
      setTimeout(doPrint, 300)
      return
    }
    let pending = images.length
    const settle = () => {
      pending -= 1
      if (pending <= 0) doPrint()
    }
    setTimeout(doPrint, 1500)
    images.forEach((img) => {
      if (img.complete) settle()
      else {
        img.onload = settle
        img.onerror = settle
      }
    })
  }, [ranking, bySeller, includeComments, subtitle])

  /** PDF (mesma engine das listas) — uma linha por avaliação. */
  const handlePdf = useCallback(async () => {
    const rows = evals
    await exportFilteredListToPdf<EvaluationRow>({
      title: 'Relatório de Avaliação por Atendimento',
      subtitle,
      filename: 'avaliacao-por-atendimento.pdf',
      rows,
      rowKey: (r) => r.id,
      columns: [
        { header: 'VENDEDOR', width: 55, value: (r) => r.seller },
        { header: 'CLIENTE', width: 55, value: (r) => r.clientName },
        { header: 'DATA', width: 18, value: (r) => formatDia(r.dateRaw) },
        { header: 'NOTA (1-5)', width: 14, value: (r) => `${r.rating}/5` },
        {
          header: 'COMENTÁRIO',
          width: 70,
          value: (r) => (includeComments ? r.comment || '—' : 'NÃO SOLICITADO'),
        },
      ],
    })
  }, [evals, includeComments, subtitle])

  const handleReset = () => {
    setPreset('todos')
    setStartDate('')
    setEndDate('')
    setSellerFilter('TODOS')
  }

  const handlePresetChange = (p: PeriodPreset) => {
    setPreset(p)
    if (p !== 'personalizado') {
      const r = computePresetRange(p)
      setStartDate(r.start)
      setEndDate(r.end)
    }
  }

  return (
    <div className="p-3 sm:p-6 space-y-4 bg-slate-50 dark:bg-[#0F172A] min-h-dvh">
      <ReportFilterBar
        title="AVALIAÇÃO POR ATENDIMENTO"
        description="RANKING DE VENDEDORES AVALIADOS PELOS CLIENTES (1 A 5 ESTRELAS)"
        preset={preset}
        onPresetChange={handlePresetChange}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        totalCount={evals.length}
        onReset={handleReset}
        canExport={false}
        onExportCSV={() => {}}
        onExportXLSX={() => {}}
        extraActions={
          <>
            <Button
              variant="outline"
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
              onClick={handlePdf}
              disabled={loading}
              aria-label="Exportar PDF do relatório"
            >
              <FileText className="h-4 w-4 text-white" />
              <span className="text-white">PDF</span>
            </Button>
            <Button
              variant="outline"
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
              onClick={handlePrint}
              disabled={loading}
              aria-label="Imprimir relatório de avaliação"
            >
              <Printer className="h-4 w-4 text-white" />
              <span className="text-white">IMPRIMIR</span>
            </Button>
          </>
        }
      />

      {/* Filtros extras: vendedor + toggle de comentários */}
      <div className="bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl p-3 shadow-xs flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="w-full sm:w-64">
          <label className="text-[10px] font-bold text-[#5A6D80] dark:text-[#94A3B8] uppercase block mb-1">
            VENDEDOR
          </label>
          <Select value={sellerFilter} onValueChange={setSellerFilter}>
            <SelectTrigger className="h-9 text-xs uppercase font-medium bg-[#F8FAFC] dark:bg-[#0F172A]">
              <SelectValue placeholder="TODOS" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TODOS" className="text-xs uppercase">
                TODOS OS VENDEDORES
              </SelectItem>
              {sellers.map((s) => (
                <SelectItem key={s} value={s} className="text-xs uppercase">
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 h-9">
          <Checkbox
            id="incluir-comentarios"
            checked={includeComments}
            onCheckedChange={(v) => setIncludeComments(v === true)}
          />
          <Label
            htmlFor="incluir-comentarios"
            className="text-xs font-semibold uppercase text-[#1B2A38] dark:text-[#E2E8F0] cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5 inline mr-1 text-[#2070A0] dark:text-[#6DB8E8]" />
            Incluir comentários das avaliações
          </Label>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#5A6D80] dark:text-[#94A3B8]">
          <Loader2 className="h-5 w-5 animate-spin" />
          CARREGANDO AVALIAÇÕES...
        </div>
      ) : (
        <>
          {/* Ranking */}
          <div className="bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl shadow-xs overflow-hidden">
            <div className="px-3 py-2 bg-[#2070A0] text-white text-xs font-bold uppercase">
              Ranking de vendedores (melhor média primeiro)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[10px] uppercase text-[#5A6D80] dark:text-[#94A3B8] border-b border-[#D6E3EE] dark:border-[#334155]">
                    <th className="px-3 py-2 w-14">Pos.</th>
                    <th className="px-3 py-2">Vendedor</th>
                    <th className="px-3 py-2">Média</th>
                    <th className="px-3 py-2 text-center">Estrelas</th>
                    <th className="px-3 py-2 text-center">Avaliações</th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-8 text-center text-[#5A6D80] dark:text-[#94A3B8]"
                      >
                        Nenhuma avaliação registrada no período selecionado.
                      </td>
                    </tr>
                  )}
                  {ranking.map((r, i) => (
                    <tr
                      key={r.seller}
                      className={`border-b border-[#E2E8F0] dark:border-[#334155] ${
                        i === 0 ? 'bg-amber-50/70 dark:bg-amber-950/20' : ''
                      }`}
                    >
                      <td className="px-3 py-2 font-bold text-[#2070A0] dark:text-[#6DB8E8]">
                        {i + 1}º
                      </td>
                      <td className="px-3 py-2 font-semibold text-[#1B2A38] dark:text-[#E2E8F0]">
                        {r.seller}
                        {i === 0 && (
                          <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#2070A0] text-white text-[9px] font-bold px-2 py-0.5 uppercase align-middle">
                            <Trophy className="h-3 w-3" /> Melhor avaliado
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-bold text-[#1B2A38] dark:text-[#E2E8F0]">
                        {r.avg.toFixed(2).replace('.', ',')}
                      </td>
                      <td className="px-3 py-2">
                        <Stars value={r.avg} />
                      </td>
                      <td className="px-3 py-2 text-center text-[#5A6D80] dark:text-[#94A3B8]">
                        {r.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detalhamento por vendedor */}
          {best && (
            <p className="text-xs text-[#5A6D80] dark:text-[#94A3B8] uppercase font-semibold">
              Destaque do período:{' '}
              <span className="text-[#2070A0] dark:text-[#6DB8E8]">{best.seller}</span> — média{' '}
              {best.avg.toFixed(2).replace('.', ',')} em {best.total} avaliação(ões)
            </p>
          )}
          {Array.from(bySeller.entries()).map(([seller, list]) => {
            const avg = list.reduce((a, e) => a + e.rating, 0) / (list.length || 1)
            return (
              <div
                key={seller}
                className="bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl shadow-xs overflow-hidden"
              >
                <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#EBF3F8] dark:bg-[#1E3A52] border-b border-[#D6E3EE] dark:border-[#334155]">
                  <span className="text-xs font-bold uppercase text-[#1B2A38] dark:text-[#E2E8F0]">
                    {seller}
                  </span>
                  <Stars value={avg} />
                  <span className="text-[11px] font-semibold text-[#5A6D80] dark:text-[#94A3B8]">
                    média {avg.toFixed(2).replace('.', ',')} · {list.length} avaliação(ões)
                  </span>
                </div>
                <ul className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                  {list.map((e) => (
                    <li key={e.id} className="px-3 py-2 flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="text-[11px] font-semibold text-[#2070A0] dark:text-[#6DB8E8] w-20 shrink-0">
                          {formatDia(e.dateRaw)}
                        </span>
                        <span className="text-xs font-semibold text-[#1B2A38] dark:text-[#E2E8F0] flex-1 min-w-40">
                          {e.clientName}
                        </span>
                        <Stars value={e.rating} />
                        <span className="text-[11px] font-bold text-[#5A6D80] dark:text-[#94A3B8]">
                          {e.rating}/5
                        </span>
                      </div>
                      {includeComments && e.comment && (
                        <p className="text-[11px] text-[#33475B] dark:text-[#B8C7D6] pl-0 sm:pl-20 italic">
                          “{e.comment}”
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}

export default RelatorioAvaliacaoAtendimento
