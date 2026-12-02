import { useState, useMemo } from 'react'
import {
  startOfDay,
  endOfDay,
  subDays,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  format,
} from 'date-fns'
import type { PeriodPreset } from '@/components/ReportFilterBar'

/**
 * [0.0.1092] Candidatos de data de um valor cru (ISO PocketBase ou timestamp).
 * Um datetime gravado como meia-noite UTC ('2026-12-01 00:00:00.000Z') cai no
 * dia ANTERIOR (30/11) num browser em UTC−3 — o que zerava o Relatório de
 * Propostas no período "ESTE MÊS". Como a listagem de PS (serviceProposals),
 * aceitamos o registro se QUALQUER candidato (data UTC ou data local) cair
 * dentro do intervalo.
 */
const extractDateCandidates = (raw?: string | null): string[] => {
  if (!raw) return []
  const s = String(raw).trim()
  if (!s) return []
  const candidates = new Set<string>()
  const slice10 = s.slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(slice10)) {
    candidates.add(slice10)
  }
  try {
    const d = new Date(s.includes('T') ? s : s.replace(' ', 'T'))
    if (!isNaN(d.getTime())) {
      const year = d.getFullYear()
      const month = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      candidates.add(`${year}-${month}-${day}`)
    }
  } catch {
    /* ignore */
  }
  return Array.from(candidates)
}

export function useReportPeriod(defaultPreset: PeriodPreset = 'mes') {
  const [preset, setPreset] = useState<PeriodPreset>(defaultPreset)
  const [startDate, setStartDate] = useState<string>(() => {
    const start = startOfMonth(new Date())
    return format(start, 'yyyy-MM-dd')
  })
  const [endDate, setEndDate] = useState<string>(() => {
    const end = endOfMonth(new Date())
    return format(end, 'yyyy-MM-dd')
  })

  const handlePresetChange = (newPreset: PeriodPreset) => {
    setPreset(newPreset)
    const now = new Date()
    if (newPreset === 'hoje') {
      const d = format(now, 'yyyy-MM-dd')
      setStartDate(d)
      setEndDate(d)
    } else if (newPreset === 'ontem') {
      const yesterday = subDays(now, 1)
      const d = format(yesterday, 'yyyy-MM-dd')
      setStartDate(d)
      setEndDate(d)
    } else if (newPreset === 'semana') {
      setStartDate(format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd'))
      setEndDate(format(endOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd'))
    } else if (newPreset === 'mes') {
      setStartDate(format(startOfMonth(now), 'yyyy-MM-dd'))
      setEndDate(format(endOfMonth(now), 'yyyy-MM-dd'))
    } else if (newPreset === 'ano') {
      setStartDate(format(startOfYear(now), 'yyyy-MM-dd'))
      setEndDate(format(endOfYear(now), 'yyyy-MM-dd'))
    } else if (newPreset === 'todos') {
      setStartDate('')
      setEndDate('')
    }
  }

  const isDateInRange = useMemo(() => {
    return (itemDateStr?: string | null): boolean => {
      if (preset === 'todos') return true
      if (!itemDateStr) return false
      // Se não houver filtro de datas ativo
      if (!startDate && !endDate) return true

      // [0.0.1092] Comparação por STRING de data (YYYY-MM-DD), com candidatos
      // UTC + local — imune ao fuso (meia-noite UTC vira dia anterior em UTC−3)
      // e ao new Date() com espaço ('2026-12-01 10:00:00.000Z' = Invalid Date no
      // Safari, que zerava o filtro em iOS/Mac).
      const candidates = extractDateCandidates(itemDateStr)
      if (candidates.length === 0) return false

      return candidates.some((day) => {
        if (startDate && day < startDate) return false
        if (endDate && day > endDate) return false
        return true
      })
    }
  }, [preset, startDate, endDate])

  const resetPeriod = () => {
    handlePresetChange(defaultPreset)
  }

  return {
    preset,
    setPreset,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    handlePresetChange,
    isDateInRange,
    resetPeriod,
  }
}
