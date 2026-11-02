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

      try {
        const itemDate = new Date(itemDateStr)
        if (isNaN(itemDate.getTime())) return false

        if (startDate) {
          const s = startOfDay(new Date(startDate + 'T00:00:00'))
          if (itemDate < s) return false
        }
        if (endDate) {
          const e = endOfDay(new Date(endDate + 'T23:59:59'))
          if (itemDate > e) return false
        }
        return true
      } catch {
        return false
      }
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
