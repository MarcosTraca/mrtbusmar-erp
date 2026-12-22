/**
 * [0.0.1244] RELATÓRIO DE PRODUÇÃO/DISTRIBUIÇÃO
 * Lista os itens/desenhos de distribuição das OS no período filtrado — a MESMA
 * fonte da tela de Distribuição (src/pages/ProducaoDistribuicao.tsx): anexos da
 * categoria 'drawings' fisicamente gravados no card 5 da OS (diretos ou cópias
 * 'ps_drawings' da geração), SEM o espelho de leitura da PS (regra 0.0.1240/0.0.1241).
 *
 * Data usada no filtro de período: a data em que o anexo entrou na distribuição —
 * att.uploadedAt (gravado no upload do card 5) e, como fallback, a criação da OS
 * (order.created, depois issue_date). Comparação por STRING YYYY-MM-DD derivada
 * no fuso LOCAL (mesma técnica de extractDateCandidates em serviceOrders.ts),
 * evitando o erro de fuso UTC+local registrado na 0.0.1092.
 *
 * Anomalias legadas: parse tolerante (parseOrderAttachments) + try/catch por OS —
 * um registro anômalo devolve lista vazia e nunca derruba o relatório (padrão 0.0.1236).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { ReportFilterBar } from '@/components/ReportFilterBar'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Printer,
  FileText,
  Loader2,
  Download,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { useToast } from '@/hooks/use-toast'
import { exportFilteredListToPdf } from '@/lib/listPdfExport'
import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'
import {
  parseOrderAttachments,
  downloadOrderAttachment,
  formatOrderOfficialNumber,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import { resolveOrderAttachmentBlock } from '@/lib/orderAttachmentBlocks'

type PeriodMode = 'livre' | 'semana' | 'dezena' | 'quinzena' | 'mes'

interface DistributionRow {
  key: string
  orderId: string
  dateStr: string // YYYY-MM-DD (fuso local)
  orderNumber: string
  clientId: string
  clientName: string
  fileName: string
  att: any
  record: { id: string; files?: string[] | string | null } | null
}

// [0.0.1241] Espelho de leitura da PS (0.0.1238) NÃO alimenta a Distribuição.
// CÓPIA EXATA da isPsMirrorAttachment da tela de Distribuição
// (src/pages/ProducaoDistribuicao.tsx) — mesma regra, mesmo fallback defensivo.
const isPsMirrorAttachment = (att: unknown): boolean => {
  if (!att || typeof att !== 'object') return false
  const a = att as Record<string, any>
  if (a.source === 'ps_mirror') return true
  if (a.source) return false // 'ps_drawings' (cópia da geração) e demais origens passam
  const hasCreatedMark = typeof a.created === 'string' && a.created.includes('T')
  const hasUploadedAt = typeof a.uploadedAt === 'string' && a.uploadedAt.trim() !== ''
  const hasOwnUrl =
    String(a.file_url || '').trim() !== '' || String(a.file_data || '').trim() !== ''
  return hasCreatedMark && !hasUploadedAt && !hasOwnUrl
}

/** [0.0.1240] Tudo da categoria 'drawings', qualquer extensão (.zip inclui). */
function isDistributionVisibleAttachment(att: any): boolean {
  return resolveOrderAttachmentBlock(att?.category) === 'drawings' && !isPsMirrorAttachment(att)
}

const isoLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const lastDayOfMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate()

/** ISO/'YYYY-MM-DD' → YYYY-MM-DD no fuso LOCAL (sem deslocamento UTC). */
function toLocalDateStr(raw: string): string {
  const s = String(raw || '').trim()
  if (!s) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(s.slice(0, 10)) && s.length === 10) return s.slice(0, 10)
  try {
    const d = new Date(s)
    if (!isNaN(d.getTime())) return isoLocal(d)
  } catch {
    /* ignore */
  }
  return ''
}

function formatDia(dateStr: string): string {
  return dateStr ? dateStr.split('-').reverse().join('/') : '—'
}

const esc = (s: string) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const RelatorioProducaoDistribuicao: React.FC = () => {
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [allRows, setAllRows] = useState<DistributionRow[]>([])
  const [clients, setClients] = useState<{ id: string; name: string; trade_name?: string }[]>([])
  const [clientFilter, setClientFilter] = useState('TODOS')

  const now = new Date()
  const [mode, setMode] = useState<PeriodMode>('livre')
  const [dezenaIdx, setDezenaIdx] = useState(0)
  const [quinzIdx, setQuinzIdx] = useState(0)
  const [baseMonth, setBaseMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1))
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  /** Calcula o intervalo do atalho escolhido e aplica nas datas. */
  const applyPeriod = useCallback((m: PeriodMode, month: Date, dz: number, qz: number) => {
    if (m === 'livre') return
    if (m === 'semana') {
      const t = new Date()
      const dow = (t.getDay() + 6) % 7 // segunda = 0
      const start = new Date(t.getFullYear(), t.getMonth(), t.getDate() - dow)
      const end = new Date(start)
      end.setDate(end.getDate() + 6)
      setStartDate(isoLocal(start))
      setEndDate(isoLocal(end))
      return
    }
    const y = month.getFullYear()
    const mo = month.getMonth()
    const last = lastDayOfMonth(y, mo)
    if (m === 'mes') {
      setStartDate(isoLocal(new Date(y, mo, 1)))
      setEndDate(isoLocal(new Date(y, mo, last)))
    } else if (m === 'dezena') {
      const s = dz === 0 ? 1 : dz === 1 ? 11 : 21
      const e = dz === 0 ? 10 : dz === 1 ? 20 : last
      setStartDate(isoLocal(new Date(y, mo, s)))
      setEndDate(isoLocal(new Date(y, mo, e)))
    } else {
      const s = qz === 0 ? 1 : 16
      const e = qz === 0 ? 15 : last
      setStartDate(isoLocal(new Date(y, mo, s)))
      setEndDate(isoLocal(new Date(y, mo, e)))
    }
  }, [])

  const handleMode = (m: PeriodMode) => {
    setMode(m)
    applyPeriod(m, baseMonth, dezenaIdx, quinzIdx)
  }

  const shiftMonth = (delta: number) => {
    const nm = new Date(baseMonth.getFullYear(), baseMonth.getMonth() + delta, 1)
    setBaseMonth(nm)
    if (mode === 'dezena' || mode === 'quinzena' || mode === 'mes') {
      applyPeriod(mode, nm, dezenaIdx, quinzIdx)
    }
  }

  const loadRows = useCallback(async () => {
    setLoading(true)
    try {
      const [orders, clientRecords] = await Promise.all([
        pb.collection('service_orders').getFullList<ServiceOrderModel>({
          // 'files' entra para montar o recordRef do download (padrão 0.0.1195/0.0.1210)
          fields:
            'id,number,order_seq,order_year,client,created,issue_date,attachments_data,files,description,ref_proposal_number',
          sort: '-created',
        }),
        pb
          .collection('clients')
          .getFullList<any>({ fields: 'id,name,trade_name', sort: 'name' })
          .catch(() => [] as any[]),
      ])
      setClients(
        clientRecords.map((c) => ({ id: c.id, name: c.name || '', trade_name: c.trade_name })),
      )
      const clientsById = new Map(
        clientRecords.map((c) => [c.id, (c.name || c.trade_name || '—').toUpperCase()]),
      )

      const rows: DistributionRow[] = []
      for (const order of orders) {
        try {
          // [0.0.1210] recordRef: id + campo 'files' — resolve file_url legado vazio/404
          const record = {
            id: order.id,
            files: (order as any).files,
            description: (order as any).description,
            ref_proposal_number: (order as any).ref_proposal_number,
          }
          const attachments = parseOrderAttachments((order as any).attachments_data, record as any)
          for (const att of attachments) {
            if (!isDistributionVisibleAttachment(att)) continue
            // Data de entrada na distribuição: uploadedAt do anexo; fallback = OS.
            const attDate =
              toLocalDateStr(String((att as any).uploadedAt || '')) ||
              toLocalDateStr(String((order as any).created || '')) ||
              toLocalDateStr(String((order as any).issue_date || ''))
            if (!attDate) continue
            rows.push({
              key: `${order.id}/${String(att.id || att.name)}`,
              orderId: order.id,
              dateStr: attDate,
              orderNumber: formatOrderOfficialNumber(
                order.number,
                (order as any).order_seq,
                (order as any).order_year,
              ),
              clientId: String(order.client || ''),
              clientName: clientsById.get(String(order.client || '')) || '—',
              fileName: String(att.name || 'arquivo'),
              att,
              record,
            })
          }
        } catch (err) {
          // [0.0.1236] OS anômala devolve 0 linhas, nunca derruba o relatório
          console.warn('[0.0.1244] OS com anexos anômalos ignorada:', order?.id, err)
        }
      }
      rows.sort(
        (a, b) => b.dateStr.localeCompare(a.dateStr) || a.clientName.localeCompare(b.clientName),
      )
      setAllRows(rows)
    } catch (err) {
      console.warn('Erro ao carregar distribuições:', err)
      toast({
        title: 'Erro ao carregar distribuições',
        description: 'Não foi possível buscar os anexos de distribuição das ordens de serviço.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadRows()
  }, [loadRows])

  const filteredRows = useMemo(() => {
    return allRows.filter((r) => {
      if (startDate && r.dateStr < startDate) return false
      if (endDate && r.dateStr > endDate) return false
      if (clientFilter && clientFilter !== 'TODOS' && r.clientId !== clientFilter) return false
      return true
    })
  }, [allRows, startDate, endDate, clientFilter])

  /** Resumo: total no período + contagem por cliente. */
  const clientCounts = useMemo(() => {
    const map = new Map<string, { name: string; total: number }>()
    for (const r of filteredRows) {
      const cur = map.get(r.clientId) || { name: r.clientName, total: 0 }
      cur.total += 1
      map.set(r.clientId, cur)
    }
    return Array.from(map.entries())
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
  }, [filteredRows])

  const ordersInRange = useMemo(
    () => new Set(filteredRows.map((r) => r.orderId)).size,
    [filteredRows],
  )

  const monthLabel = useMemo(
    () => baseMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).toUpperCase(),
    [baseMonth],
  )

  const subtitle = useMemo(() => {
    const parts: string[] = []
    if (startDate) parts.push(`DE ${formatDia(startDate)}`)
    if (endDate) parts.push(`ATÉ ${formatDia(endDate)}`)
    if (clientFilter !== 'TODOS') {
      const c = clients.find((x) => x.id === clientFilter)
      if (c) parts.push(`CLIENTE: ${(c.name || '').toUpperCase()}`)
    }
    return parts.join('  ·  ') || 'TODOS OS PERÍODOS'
  }, [startDate, endDate, clientFilter, clients])

  const handleDownload = async (row: DistributionRow) => {
    try {
      await downloadOrderAttachment(row.att, row.record as any)
    } catch (err) {
      console.warn('Download falhou:', err)
      toast({
        title: 'Erro no download',
        description: 'Não foi possível baixar o anexo selecionado.',
        variant: 'destructive',
      })
    }
  }

  const handleReset = () => {
    setMode('livre')
    setStartDate('')
    setEndDate('')
    setClientFilter('TODOS')
  }

  /** Impressão A4 no padrão das folhas do sistema (sem toasts na janela de impressão). */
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

    const rowsHtml = filteredRows
      .map(
        (r, i) => `<tr class="${i % 2 === 1 ? 'zebra' : ''}">
          <td>${esc(formatDia(r.dateStr))}</td>
          <td>${esc(r.orderNumber)}</td>
          <td>${esc(r.clientName)}</td>
          <td>${esc(r.fileName)}</td>
        </tr>`,
      )
      .join('')

    const countsHtml = clientCounts
      .map(
        (c) => `<tr class="${c.total % 2 === 0 ? 'zebra' : ''}">
          <td>${esc(c.name)}</td>
          <td class="num">${c.total}</td>
        </tr>`,
      )
      .join('')

    const win = window.open('', '_blank', 'width=1200,height=800')
    if (!win) return
    win.document.write(`<!DOCTYPE html>
<html lang="pt-BR" translate="no">
<head><meta charset="utf-8" /><title>Relatório de Produção/Distribuição</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #1B2A38; margin: 0; }
  .head { background: #2070A0; color: #fff; padding: 10px 14px; display: flex; align-items: center; gap: 12px; }
  .head img { max-height: 42px; max-width: 130px; object-fit: contain; }
  .head h1 { font-size: 14px; margin: 0; text-transform: uppercase; }
  .head h2 { font-size: 11px; margin: 2px 0 0; text-transform: uppercase; opacity: 0.9; }
  .head .meta { font-size: 9px; opacity: 0.85; margin-top: 2px; }
  .summary { display: flex; gap: 8px; margin: 10px 0; }
  .summary .box { border: 1px solid #D6E3EE; border-radius: 6px; padding: 6px 10px; font-size: 9px; text-transform: uppercase; color: #5A6D80; }
  .summary .box b { display: block; font-size: 14px; color: #2070A0; }
  h3 { font-size: 11px; color: #2070A0; text-transform: uppercase; margin: 14px 0 4px; border-bottom: 1.5px solid #2070A0; padding-bottom: 3px; }
  table { width: 100%; border-collapse: collapse; font-size: 9.5px; margin-bottom: 4px; }
  th { background: #2070A0; color: #fff; border: 1px solid #1B5A80; padding: 4px 6px; font-size: 9px; text-transform: uppercase; text-align: left; }
  td { border: 1px solid #D6E3EE; padding: 4px 6px; vertical-align: top; }
  tr.zebra td { background: #F1F7FB; }
  td.num, th.num { text-align: center; }
  .empty { font-size: 11px; color: #5A6D80; padding: 16px 0; text-align: center; }
</style></head>
<body>
  <div class="head">
    ${logoSrc ? `<img src="${esc(logoSrc)}" alt="Logo" />` : ''}
    <div>
      <h1>${esc(legalName)}</h1>
      <h2>Relatório de Produção/Distribuição</h2>
      <div class="meta">${esc(subtitle)} &nbsp;·&nbsp; EMITIDO EM ${formatDia(isoLocal(new Date()))}</div>
    </div>
  </div>
  <div class="summary">
    <div class="box">ITENS DISTRIBUÍDOS<b>${filteredRows.length}</b></div>
    <div class="box">ORDENS DE SERVIÇO<b>${ordersInRange}</b></div>
    <div class="box">CLIENTES<b>${clientCounts.length}</b></div>
  </div>
  <h3>ITENS DISTRIBUÍDOS NO PERÍODO</h3>
  ${
    filteredRows.length
      ? `<table><thead><tr><th style="width:14%">DATA</th><th style="width:14%">OS Nº</th><th style="width:32%">CLIENTE</th><th>ARQUIVO</th></tr></thead><tbody>${rowsHtml}</tbody></table>`
      : '<div class="empty">NENHUM ITEM DISTRIBUÍDO NO PERÍODO SELECIONADO</div>'
  }
  ${
    clientCounts.length
      ? `<h3>CONTAGEM POR CLIENTE</h3><table><thead><tr><th>CLIENTE</th><th class="num" style="width:18%">ITENS</th></tr></thead><tbody>${countsHtml}</tbody></table>`
      : ''
  }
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
  }, [filteredRows, clientCounts, ordersInRange, subtitle])

  const handlePdf = useCallback(async () => {
    await exportFilteredListToPdf<DistributionRow>({
      title: 'Relatório de Produção/Distribuição',
      subtitle,
      filename: 'producao-distribuicao.pdf',
      rows: filteredRows,
      rowKey: (r) => r.key,
      columns: [
        { header: 'DATA', width: 20, value: (r) => formatDia(r.dateStr) },
        { header: 'OS Nº', width: 18, value: (r) => r.orderNumber },
        { header: 'CLIENTE', width: 60, value: (r) => r.clientName },
        { header: 'ARQUIVO', width: 80, value: (r) => r.fileName },
      ],
    })
  }, [filteredRows, subtitle])

  const presetBtn = (label: string, active: boolean, onClick: () => void) => (
    <Button
      type="button"
      size="sm"
      variant={active ? 'default' : 'outline'}
      onClick={onClick}
      className={`h-8 text-[10px] font-bold uppercase px-2.5 ${
        active
          ? 'bg-[#2070A0] text-white hover:bg-[#1B5A80]'
          : 'border-[#D6E3EE] dark:border-[#334155] text-[#5A6D80] dark:text-[#94A3B8] hover:text-[#2070A0]'
      }`}
    >
      {label}
    </Button>
  )

  return (
    <div className="p-3 sm:p-6 space-y-4 bg-slate-50 dark:bg-[#0F172A] min-h-dvh">
      <ReportFilterBar
        title="PRODUÇÃO / DISTRIBUIÇÃO"
        description="ITENS E DESENHOS DISTRIBUÍDOS PELAS ORDENS DE SERVIÇO NO PERÍODO"
        preset={mode === 'livre' ? 'personalizado' : 'personalizado'}
        onPresetChange={() => {}}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={(d) => setStartDate(d)}
        onEndDateChange={(d) => setEndDate(d)}
        totalCount={filteredRows.length}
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
              aria-label="Imprimir relatório de distribuição"
            >
              <Printer className="h-4 w-4 text-white" />
              <span className="text-white">IMPRIMIR</span>
            </Button>
          </>
        }
      />

      {/* Atalhos de período + cliente */}
      <div className="bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl p-3 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div>
            <span className="text-[10px] font-bold text-[#5A6D80] dark:text-[#94A3B8] uppercase block mb-1">
              ATALHOS DE PERÍODO
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {presetBtn('SEMANAL', mode === 'semana', () => handleMode('semana'))}
              {presetBtn('1ª DEZENA', mode === 'dezena' && dezenaIdx === 0, () => {
                setDezenaIdx(0)
                handleMode('dezena')
              })}
              {presetBtn('2ª DEZENA', mode === 'dezena' && dezenaIdx === 1, () => {
                setDezenaIdx(1)
                handleMode('dezena')
              })}
              {presetBtn('3ª DEZENA', mode === 'dezena' && dezenaIdx === 2, () => {
                setDezenaIdx(2)
                handleMode('dezena')
              })}
              {presetBtn('1ª QUINZENA', mode === 'quinzena' && quinzIdx === 0, () => {
                setQuinzIdx(0)
                handleMode('quinzena')
              })}
              {presetBtn('2ª QUINZENA', mode === 'quinzena' && quinzIdx === 1, () => {
                setQuinzIdx(1)
                handleMode('quinzena')
              })}
              {presetBtn('MENSAL', mode === 'mes', () => handleMode('mes'))}
            </div>
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#5A6D80] dark:text-[#94A3B8] uppercase block mb-1">
              MÊS DE REFERÊNCIA
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => shiftMonth(-1)}
                aria-label="Mês anterior"
                className="h-8 w-8 p-0 border-[#D6E3EE] dark:border-[#334155]"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs font-bold text-[#2070A0] dark:text-[#6DB8E8] uppercase min-w-32 text-center">
                {monthLabel}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => shiftMonth(1)}
                aria-label="Próximo mês"
                className="h-8 w-8 p-0 border-[#D6E3EE] dark:border-[#334155]"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="w-full sm:w-64">
            <label
              htmlFor="filtro-cliente-distribuicao"
              className="text-[10px] font-bold text-[#5A6D80] dark:text-[#94A3B8] uppercase block mb-1"
            >
              CLIENTE
            </label>
            <Select value={clientFilter} onValueChange={setClientFilter}>
              <SelectTrigger
                id="filtro-cliente-distribuicao"
                className="h-9 text-xs uppercase font-medium bg-[#F8FAFC] dark:bg-[#0F172A]"
              >
                <SelectValue placeholder="TODOS" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TODOS" className="text-xs uppercase">
                  TODOS OS CLIENTES
                </SelectItem>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id} className="text-xs uppercase">
                    {(c.name || c.trade_name || '—').toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#5A6D80] dark:text-[#94A3B8]">
          <Loader2 className="h-5 w-5 animate-spin" />
          CARREGANDO DISTRIBUIÇÕES...
        </div>
      ) : (
        <>
          {/* Resumo */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl shadow-xs p-3">
              <div className="text-[10px] font-bold uppercase text-[#5A6D80] dark:text-[#94A3B8]">
                Itens distribuídos
              </div>
              <div className="text-2xl font-bold text-[#2070A0] dark:text-[#6DB8E8]">
                {filteredRows.length}
              </div>
            </div>
            <div className="bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl shadow-xs p-3">
              <div className="text-[10px] font-bold uppercase text-[#5A6D80] dark:text-[#94A3B8]">
                Ordens de serviço
              </div>
              <div className="text-2xl font-bold text-[#2070A0] dark:text-[#6DB8E8]">
                {ordersInRange}
              </div>
            </div>
            <div className="bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl shadow-xs p-3">
              <div className="text-[10px] font-bold uppercase text-[#5A6D80] dark:text-[#94A3B8]">
                Clientes no período
              </div>
              <div className="text-2xl font-bold text-[#2070A0] dark:text-[#6DB8E8]">
                {clientCounts.length}
              </div>
            </div>
          </div>

          {/* Contagem por cliente */}
          {clientCounts.length > 0 && (
            <div className="bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl shadow-xs p-3">
              <div className="text-[10px] font-bold uppercase text-[#5A6D80] dark:text-[#94A3B8] mb-2 flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" /> Itens por cliente
              </div>
              <div className="flex flex-wrap gap-2">
                {clientCounts.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3F8] dark:bg-[#1E3A52] px-2.5 py-1 text-[11px] font-semibold text-[#1B2A38] dark:text-[#E2E8F0]"
                  >
                    {c.name}
                    <span className="rounded-full bg-[#2070A0] text-white text-[10px] font-bold px-1.5 py-0.5">
                      {c.total}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Tabela de itens */}
          <div className="bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl shadow-xs overflow-hidden">
            <div className="px-3 py-2 bg-[#2070A0] text-white text-xs font-bold uppercase">
              Itens distribuídos no período
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[10px] uppercase text-[#5A6D80] dark:text-[#94A3B8] border-b border-[#D6E3EE] dark:border-[#334155]">
                    <th className="px-3 py-2 w-24">Data</th>
                    <th className="px-3 py-2 w-28">OS Nº</th>
                    <th className="px-3 py-2">Cliente</th>
                    <th className="px-3 py-2">Arquivo</th>
                    <th className="px-3 py-2 w-20 text-center">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-8 text-center text-[#5A6D80] dark:text-[#94A3B8]"
                      >
                        Nenhum item distribuído no período selecionado.
                      </td>
                    </tr>
                  )}
                  {filteredRows.map((r, i) => (
                    <tr
                      key={r.key}
                      className={`border-b border-[#E2E8F0] dark:border-[#334155] ${
                        i % 2 === 1 ? 'bg-[#F8FAFC] dark:bg-[#16202E]' : ''
                      }`}
                    >
                      <td className="px-3 py-2 font-semibold text-[#2070A0] dark:text-[#6DB8E8] whitespace-nowrap">
                        {formatDia(r.dateStr)}
                      </td>
                      <td className="px-3 py-2 font-semibold text-[#1B2A38] dark:text-[#E2E8F0] whitespace-nowrap">
                        {r.orderNumber}
                      </td>
                      <td className="px-3 py-2 text-[#1B2A38] dark:text-[#E2E8F0]">
                        {r.clientName}
                      </td>
                      <td className="px-3 py-2 text-[#33475B] dark:text-[#B8C7D6] break-all">
                        {r.fileName}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDownload(r)}
                          aria-label={`Baixar anexo ${r.fileName}`}
                          className="h-7 w-7 p-0 text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5A80]"
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default RelatorioProducaoDistribuicao
