import React, { useState, useEffect, useMemo } from 'react'
import { useAuth } from '@/hooks/use-auth'
import {
  Calendar as CalendarIcon,
  Plus,
  Video,
  Clock,
  User,
  Building,
  Users,
  Search,
  ChevronLeft,
  ChevronRight,
  Camera,
  Trash2,
  Edit,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  Tag,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import type { AgendaEvent, AgendaEventFormData, AgendaEventType } from '@/services/agenda'
import {
  listAgendaEvents,
  createAgendaEvent,
  updateAgendaEvent,
  deleteAgendaEvent,
  AGENDA_EVENT_TYPES,
  AGENDA_STATUS_OPTIONS,
  normalizeMeetingUrl,
  isMeetingImminentOrActive,
  getLocalTodayStr,
  getLocalDateString,
} from '@/services/agenda'
import { DeviceTestModal } from '@/components/DeviceTestModal'
import { AgendaEventFormModal } from '@/components/AgendaEventFormModal'
import { isUserAdmin } from '@/services/menuPermissions'

type ViewMode = 'dia' | 'semana' | 'mes' | 'lista'

export default function Agenda() {
  const { user } = useAuth()
  const { toast } = useToast()
  const isAdmin = user ? isUserAdmin(user) : false

  const [events, setEvents] = useState<AgendaEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('mes')
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date())

  // Filtros
  const [searchTerm, setSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('todos')
  const [statusFilter, setStatusFilter] = useState<string>('todos')

  // Modais
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<AgendaEvent | null>(null)
  const [isDeviceModalOpen, setIsDeviceModalOpen] = useState(false)

  // Carrega eventos
  const loadEvents = async () => {
    setIsLoading(true)
    try {
      const data = await listAgendaEvents(user)
      setEvents(data)
    } catch (err) {
      console.error('Erro ao carregar agenda:', err)
      toast({
        title: 'ERRO AO CARREGAR AGENDA',
        description: 'NÃO FOI POSSÍVEL OBTER OS COMPROMISSOS DO SERVIDOR.',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadEvents()
  }, [user?.id])

  // Manipulação de salvamento
  const handleSaveEvent = async (formData: AgendaEventFormData, id?: string) => {
    if (id) {
      await updateAgendaEvent(id, formData)
      toast({
        title: 'COMPROMISSO ATUALIZADO',
        description: 'AS ALTERAÇÕES FORAM SALVAS COM SUCESSO.',
      })
    } else {
      await createAgendaEvent(formData, user)
      toast({
        title: 'COMPROMISSO CRIADO COM SUCESSO',
        description:
          formData.target_mode !== 'self'
            ? 'NOTIFICAÇÕES POR E-MAIL FORAM DISPARADAS PARA OS DESTINATÁRIOS.'
            : 'COMPROMISSO REGISTRADO NA SUA AGENDA PESSOAL.',
      })
    }
    await loadEvents()
  }

  // Exclusão
  const handleDeleteEvent = async (event: AgendaEvent) => {
    // Permissão: admin pode tudo; colaborador só se criou
    if (!isAdmin && event.created_by !== user?.id) {
      alert('VOCÊ SÓ PODE EXCLUIR COMPROMISSOS CRIADOS POR VOCÊ.')
      return
    }

    if (window.confirm(`DESEJA REALMENTE EXCLUIR O COMPROMISSO "${event.title}"?`)) {
      try {
        await deleteAgendaEvent(event.id)
        toast({
          title: 'COMPROMISSO EXCLUÍDO',
          description: 'O REGISTRO FOI REMOVIDO DA AGENDA.',
        })
        await loadEvents()
      } catch (err: any) {
        toast({
          title: 'ERRO AO EXCLUIR',
          description: err.message || 'FALHA NA COMUNICAÇÃO COM O SERVIDOR.',
          variant: 'destructive',
        })
      }
    }
  }

  // Navegação de datas
  const navigateDate = (direction: 'prev' | 'next' | 'today') => {
    if (direction === 'today') {
      setSelectedDate(new Date())
      return
    }

    const newDate = new Date(selectedDate)
    if (viewMode === 'dia') {
      newDate.setDate(newDate.getDate() + (direction === 'next' ? 1 : -1))
    } else if (viewMode === 'semana') {
      newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7))
    } else if (viewMode === 'mes') {
      newDate.setDate(1) // evita overflow de meses com 28/30/31 dias
      newDate.setMonth(newDate.getMonth() + (direction === 'next' ? 1 : -1))
    }
    setSelectedDate(newDate)
  }
  // Filtragem dos eventos
  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      // Busca texto
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase()
        const matchesTitle = ev.title.toLowerCase().includes(term)
        const matchesDesc = (ev.description || '').toLowerCase().includes(term)
        const matchesCreator = (ev.created_by_name || '').toLowerCase().includes(term)
        if (!matchesTitle && !matchesDesc && !matchesCreator) return false
      }

      // Filtro tipo
      if (typeFilter !== 'todos' && ev.type !== typeFilter) {
        return false
      }

      // Filtro status
      if (statusFilter !== 'todos' && ev.status !== statusFilter) {
        return false
      }

      return true
    })
  }, [events, searchTerm, typeFilter, statusFilter])

  const todayStr = useMemo(() => getLocalTodayStr(), [])

  // Helpers de formatação e visualização
  const formattedSelectedPeriod = useMemo(() => {
    const monthNames = [
      'JANEIRO',
      'FEVEREIRO',
      'MARÇO',
      'ABRIL',
      'MAIO',
      'JUNHO',
      'JULHO',
      'AGOSTO',
      'SETEMBRO',
      'OUTUBRO',
      'NOVEMBRO',
      'DEZEMBRO',
    ]

    if (viewMode === 'dia') {
      return `${selectedDate.getDate()} DE ${monthNames[selectedDate.getMonth()]} DE ${selectedDate.getFullYear()}`
    }

    if (viewMode === 'semana') {
      const startOfWeek = new Date(selectedDate)
      const day = startOfWeek.getDay()
      startOfWeek.setDate(startOfWeek.getDate() - day)

      const endOfWeek = new Date(startOfWeek)
      endOfWeek.setDate(endOfWeek.getDate() + 6)

      return `${startOfWeek.getDate()} DE ${monthNames[startOfWeek.getMonth()].slice(0, 3)} - ${endOfWeek.getDate()} DE ${monthNames[endOfWeek.getMonth()].slice(0, 3)} DE ${endOfWeek.getFullYear()}`
    }

    return `${monthNames[selectedDate.getMonth()]} DE ${selectedDate.getFullYear()}`
  }, [selectedDate, viewMode])

  // Render do Badge do tipo
  const renderTypeBadge = (type: AgendaEventType) => {
    const info = AGENDA_EVENT_TYPES.find((t) => t.value === type)
    return (
      <Badge
        className={`text-[10px] uppercase font-bold border ${info?.badgeBg || 'bg-slate-100 text-slate-700'}`}
      >
        {info?.label || type}
      </Badge>
    )
  }

  // Render do Badge de status
  const renderStatusBadge = (status: string) => {
    const info = AGENDA_STATUS_OPTIONS.find((s) => s.value === status)
    return (
      <Badge
        className={`text-[10px] uppercase font-bold border ${info?.badgeBg || 'bg-slate-100 text-slate-700'}`}
      >
        {info?.label || status}
      </Badge>
    )
  }

  // Render de Botão Entrar na Reunião
  const renderMeetingButton = (event: AgendaEvent) => {
    if (!event.video_link) return null

    const isImminent = isMeetingImminentOrActive(event.event_date, event.start_time, event.end_time)

    return (
      <a
        href={normalizeMeetingUrl(event.video_link)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block"
      >
        <Button
          size="sm"
          className={`h-7 px-2.5 text-[10px] font-bold uppercase transition-all shadow-sm flex items-center gap-1.5 ${
            isImminent
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white animate-pulse'
              : 'bg-[#2070A0] hover:bg-[#185b84] text-white'
          }`}
        >
          <Video className="w-3.5 h-3.5" />
          ENTRAR NA REUNIÃO
          <ExternalLink className="w-3 h-3 ml-0.5" />
        </Button>
      </a>
    )
  }

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-[1600px] mx-auto">
      {/* CABEÇALHO DO MÓDULO */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#E3EEF6] border border-[#D6E3EE] flex items-center justify-center text-[#2070A0] shadow-sm">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-[#1B5E86] tracking-wide uppercase">
                AGENDA CORPORATIVA MRT BUSMAR
              </h1>
              <p className="text-xs text-[#64748B] uppercase font-medium">
                COMPROMISSOS, REUNIÕES ONLINE VIA ZOOM / TEAMS / MEET E COMUNICAÇÃO INTERNA
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Botão de Teste de Câmera e Microfone */}
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsDeviceModalOpen(true)}
            className="border-[#2070A0] text-[#2070A0] hover:bg-sky-50 uppercase text-xs font-bold h-9 flex items-center gap-1.5"
          >
            <Camera className="w-4 h-4" />
            TESTAR CÂMERA E MICROFONE
          </Button>

          {/* Botão de Novo Compromisso */}
          <Button
            type="button"
            onClick={() => {
              setEditingEvent(null)
              setIsFormOpen(true)
            }}
            className="bg-[#2070A0] hover:bg-[#185b84] text-white uppercase text-xs font-bold h-9 shadow-sm flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            NOVO COMPROMISSO
          </Button>
        </div>
      </div>

      {/* BARRA DE CONTROLE: NAVEGAÇÃO TEMPORAL, VISUALIZAÇÃO E FILTROS */}
      <Card className="border-slate-200 shadow-sm bg-white">
        <CardContent className="p-3.5 space-y-3">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-3">
            {/* Navegação entre períodos */}
            <div className="flex items-center gap-2 w-full lg:w-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigateDate('today')}
                className="text-xs font-bold uppercase h-8 border-slate-300"
              >
                HOJE
              </Button>
              <div className="flex items-center border border-slate-300 rounded-md">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigateDate('prev')}
                  className="h-8 w-8 p-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigateDate('next')}
                  className="h-8 w-8 p-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>

              <span className="text-sm font-black text-slate-800 uppercase tracking-wide ml-2">
                {formattedSelectedPeriod}
              </span>
            </div>

            {/* Alternância de Modo de Visualização */}
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
              {(['dia', 'semana', 'mes', 'lista'] as ViewMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`px-3 py-1 rounded-md text-xs font-bold uppercase transition-all ${
                    viewMode === mode
                      ? 'bg-[#2070A0] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Filtros de busca, tipo e status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-slate-400" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="BUSCA COMPLETA: TÍTULO, PAUTA OU PARTICIPANTE..."
                className="pl-8 text-xs uppercase border-slate-300 h-8"
              />
            </div>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="text-xs uppercase border-slate-300 h-8">
                <SelectValue placeholder="TIPO: TODOS" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos" className="text-xs uppercase">
                  TODOS OS TIPOS
                </SelectItem>
                {AGENDA_EVENT_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value} className="text-xs uppercase">
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="text-xs uppercase border-slate-300 h-8">
                <SelectValue placeholder="STATUS: TODOS" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos" className="text-xs uppercase">
                  TODOS OS STATUS
                </SelectItem>
                {AGENDA_STATUS_OPTIONS.map((s) => (
                  <SelectItem key={s.value} value={s.value} className="text-xs uppercase">
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* ÁREA PRINCIPAL DA AGENDA CONFORME O MODO SELECIONADO */}
      {isLoading ? (
        <div className="p-12 text-center bg-white rounded-lg border border-slate-200">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#2070A0] mb-2" />
          <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">
            CARREGANDO COMPROMISSOS DA AGENDA...
          </p>
        </div>
      ) : (
        <>
          {/* MODO MÊS (GRADE MENSAL) */}
          {viewMode === 'mes' && (
            <MonthGridView
              selectedDate={selectedDate}
              events={filteredEvents}
              onSelectEvent={(ev) => {
                setEditingEvent(ev)
                setIsFormOpen(true)
              }}
              onDeleteEvent={handleDeleteEvent}
              todayStr={todayStr}
              renderMeetingButton={renderMeetingButton}
              renderTypeBadge={renderTypeBadge}
            />
          )}

          {/* MODO SEMANA */}
          {viewMode === 'semana' && (
            <WeekGridView
              selectedDate={selectedDate}
              events={filteredEvents}
              onSelectEvent={(ev) => {
                setEditingEvent(ev)
                setIsFormOpen(true)
              }}
              onDeleteEvent={handleDeleteEvent}
              todayStr={todayStr}
              renderMeetingButton={renderMeetingButton}
              renderTypeBadge={renderTypeBadge}
            />
          )}

          {/* MODO DIA */}
          {viewMode === 'dia' && (
            <DayGridView
              selectedDate={selectedDate}
              events={filteredEvents}
              onSelectEvent={(ev) => {
                setEditingEvent(ev)
                setIsFormOpen(true)
              }}
              onDeleteEvent={handleDeleteEvent}
              todayStr={todayStr}
              renderMeetingButton={renderMeetingButton}
              renderTypeBadge={renderTypeBadge}
              renderStatusBadge={renderStatusBadge}
            />
          )}

          {/* MODO LISTA */}
          {viewMode === 'lista' && (
            <EventsListView
              events={filteredEvents}
              onSelectEvent={(ev) => {
                setEditingEvent(ev)
                setIsFormOpen(true)
              }}
              onDeleteEvent={handleDeleteEvent}
              todayStr={todayStr}
              renderMeetingButton={renderMeetingButton}
              renderTypeBadge={renderTypeBadge}
              renderStatusBadge={renderStatusBadge}
            />
          )}
        </>
      )}

      {/* MODAL DE CRIAÇÃO / EDIÇÃO */}
      <AgendaEventFormModal
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        onSave={handleSaveEvent}
        onDelete={handleDeleteEvent}
        initialEvent={editingEvent}
        currentUserId={user?.id}
      />

      {/* MODAL DE TESTE DE CÂMERA E MICROFONE */}
      <DeviceTestModal open={isDeviceModalOpen} onOpenChange={setIsDeviceModalOpen} />
    </div>
  )
}

// -------------------------------------------------------------
// SUBCOMPONENTES DE VISUALIZAÇÃO DA AGENDA
// -------------------------------------------------------------

interface ViewProps {
  selectedDate: Date
  events: AgendaEvent[]
  onSelectEvent: (ev: AgendaEvent) => void
  onDeleteEvent: (ev: AgendaEvent) => void
  todayStr: string
  renderMeetingButton: (ev: AgendaEvent) => React.ReactNode
  renderTypeBadge: (type: AgendaEventType) => React.ReactNode
  renderStatusBadge?: (status: string) => React.ReactNode
}

/**
 * GRADE DO MÊS
 */
function MonthGridView({
  selectedDate,
  events,
  onSelectEvent,
  todayStr,
}: Pick<ViewProps, 'selectedDate' | 'events' | 'onSelectEvent' | 'todayStr'> & {
  onDeleteEvent?: (ev: AgendaEvent) => void
  renderMeetingButton?: (ev: AgendaEvent) => React.ReactNode
  renderTypeBadge?: (type: AgendaEventType) => React.ReactNode
}) {
  const year = selectedDate.getFullYear()
  const month = selectedDate.getMonth()

  const firstDayOfMonth = new Date(year, month, 1)
  const lastDayOfMonth = new Date(year, month + 1, 0)
  const daysInMonth = lastDayOfMonth.getDate()
  const startingDayOfWeek = firstDayOfMonth.getDay()

  const daysArray = []
  for (let i = 0; i < startingDayOfWeek; i++) {
    daysArray.push(null)
  }
  for (let d = 1; d <= daysInMonth; d++) {
    daysArray.push(d)
  }

  // Mapeia eventos por dia YYYY-MM-DD
  const eventsByDate = useMemo(() => {
    const map: Record<string, AgendaEvent[]> = {}
    events.forEach((ev) => {
      if (!map[ev.event_date]) map[ev.event_date] = []
      map[ev.event_date].push(ev)
    })
    return map
  }, [events])

  const weekDayHeaders = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']

  return (
    <Card className="border-slate-200 overflow-hidden shadow-sm bg-white">
      {/* Cabeçalho dos dias da semana */}
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-bold text-slate-700 py-2.5">
        {weekDayHeaders.map((h, i) => (
          <div key={i} className="uppercase">
            {h}
          </div>
        ))}
      </div>

      {/* Grade de dias */}
      <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-100">
        {daysArray.map((dayNum, idx) => {
          if (dayNum === null) {
            return <div key={`empty-${idx}`} className="min-h-[110px] bg-slate-50/50" />
          }

          const curDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
          const isToday = curDateStr === todayStr
          const dayEvents = eventsByDate[curDateStr] || []

          return (
            <div
              key={curDateStr}
              className={`min-h-[110px] p-1.5 transition-colors ${
                isToday
                  ? 'bg-sky-50/60 border-t-2 border-t-[#2070A0]'
                  : 'bg-white hover:bg-slate-50/70'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span
                  className={`text-xs font-bold px-1.5 py-0.5 rounded ${
                    isToday ? 'bg-[#2070A0] text-white' : 'text-slate-700'
                  }`}
                >
                  {dayNum}
                </span>

                {isToday && (
                  <Badge className="bg-[#2070A0] text-white text-[9px] uppercase px-1 py-0 font-bold">
                    HOJE
                  </Badge>
                )}

                {dayEvents.length > 0 && (
                  <span className="text-[10px] text-slate-400 font-bold">
                    {dayEvents.length} {dayEvents.length === 1 ? 'EVENTO' : 'EVENTOS'}
                  </span>
                )}
              </div>

              {/* Lista compacta de eventos do dia */}
              <div className="space-y-1 overflow-y-auto max-h-[85px]">
                {dayEvents.map((ev) => {
                  const typeInfo = AGENDA_EVENT_TYPES.find((t) => t.value === ev.type)
                  return (
                    <div
                      key={ev.id}
                      onClick={() => onSelectEvent(ev)}
                      title={`${ev.start_time} - ${ev.title}`}
                      className="p-1 rounded border text-[11px] leading-tight cursor-pointer hover:shadow-sm transition-all truncate"
                      style={{
                        backgroundColor: '#f8fafc',
                        borderLeftColor: typeInfo?.color || '#2070A0',
                        borderLeftWidth: '3px',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono font-bold text-[10px] text-slate-500">
                          {ev.start_time}
                        </span>
                        {ev.video_link && (
                          <Video className="w-3 h-3 text-[#2070A0] flex-shrink-0" />
                        )}
                      </div>
                      <span className="font-semibold text-slate-800 uppercase block truncate">
                        {ev.title}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

/**
 * GRADE DA SEMANA
 */
function WeekGridView({
  selectedDate,
  events,
  onSelectEvent,
  onDeleteEvent,
  todayStr,
  renderMeetingButton,
  renderTypeBadge,
}: ViewProps) {
  const startOfWeek = new Date(selectedDate)
  const day = startOfWeek.getDay()
  startOfWeek.setDate(startOfWeek.getDate() - day)

  const weekDays = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfWeek)
    d.setDate(d.getDate() + i)
    weekDays.push(d)
  }

  const weekDayNames = [
    'DOMINGO',
    'SEGUNDA-FEIRA',
    'TERÇA-FEIRA',
    'QUARTA-FEIRA',
    'QUINTA-FEIRA',
    'SEXTA-FEIRA',
    'SÁBADO',
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
      {weekDays.map((d, idx) => {
        const dStr = getLocalDateString(d)
        const isToday = dStr === todayStr
        const dayEvents = events.filter((ev) => ev.event_date === dStr)

        return (
          <Card
            key={dStr}
            className={`border-slate-200 shadow-sm flex flex-col ${
              isToday ? 'border-t-4 border-t-[#2070A0] bg-sky-50/20' : 'bg-white'
            }`}
          >
            <CardHeader className="p-3 border-b border-slate-100 bg-slate-50/80">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">
                    {weekDayNames[idx]}
                  </span>
                  <span className="text-base font-black text-slate-800">
                    {d.getDate()}/{d.getMonth() + 1}
                  </span>
                </div>
                {isToday && (
                  <Badge className="bg-[#2070A0] text-white text-[9px] uppercase px-1.5 py-0 font-bold">
                    HOJE
                  </Badge>
                )}
              </div>
            </CardHeader>

            <CardContent className="p-2 space-y-2 flex-1 overflow-y-auto max-h-[500px]">
              {dayEvents.length === 0 ? (
                <p className="text-[11px] text-slate-400 uppercase text-center py-6">
                  SEM COMPROMISSOS
                </p>
              ) : (
                dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#2070A0] transition-all space-y-1.5 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-1">
                      {renderTypeBadge(ev.type)}
                      <span className="text-[10px] font-mono font-bold text-slate-600">
                        {ev.start_time} - {ev.end_time}
                      </span>
                    </div>

                    <h4
                      onClick={() => onSelectEvent(ev)}
                      className="text-xs font-bold text-slate-900 uppercase cursor-pointer hover:text-[#2070A0]"
                    >
                      {ev.title}
                    </h4>

                    {ev.description && (
                      <p className="text-[11px] text-slate-500 line-clamp-2 uppercase">
                        {ev.description}
                      </p>
                    )}

                    {renderMeetingButton(ev)}

                    <div className="flex items-center justify-end gap-1 pt-1 border-t border-slate-100">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onSelectEvent(ev)}
                        className="h-6 w-6 p-0 text-slate-500 hover:text-[#2070A0]"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDeleteEvent(ev)}
                        className="h-6 w-6 p-0 text-slate-500 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

/**
 * GRADE DO DIA
 */
function DayGridView({
  selectedDate,
  events,
  onSelectEvent,
  onDeleteEvent,
  todayStr,
  renderMeetingButton,
  renderTypeBadge,
  renderStatusBadge,
}: ViewProps) {
  const dateStr = getLocalDateString(selectedDate)
  const isToday = dateStr === todayStr
  const dayEvents = events.filter((ev) => ev.event_date === dateStr)

  return (
    <div className="space-y-3">
      {isToday && (
        <div className="bg-sky-50 border border-sky-200 p-3 rounded-lg flex items-center justify-between">
          <span className="text-xs font-bold text-[#2070A0] uppercase flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            COMPROMISSOS PROGRAMADOS PARA O DIA DE HOJE
          </span>
          <Badge className="bg-[#2070A0] text-white text-xs uppercase font-bold">HOJE</Badge>
        </div>
      )}

      {dayEvents.length === 0 ? (
        <Card className="border-slate-200 bg-white p-12 text-center">
          <CalendarIcon className="w-12 h-12 mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-bold text-slate-600 uppercase">
            NENHUM COMPROMISSO AGENDADO PARA ESTE DIA
          </p>
          <p className="text-xs text-slate-400 uppercase mt-1">
            CLIQUE EM "NOVO COMPROMISSO" ACIMA PARA REGISTRAR UMA NOVA TAREFA OU REUNIÃO.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {dayEvents.map((ev) => (
            <Card
              key={ev.id}
              className="border-slate-200 bg-white hover:border-[#2070A0] shadow-sm transition-all"
            >
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {renderTypeBadge(ev.type)}
                    {renderStatusBadge && renderStatusBadge(ev.status)}
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                    {ev.start_time} ÀS {ev.end_time}
                  </span>
                </div>

                <div>
                  <h3
                    onClick={() => onSelectEvent(ev)}
                    className="text-sm font-black text-slate-900 uppercase cursor-pointer hover:text-[#2070A0]"
                  >
                    {ev.title}
                  </h3>
                  {ev.description && (
                    <p className="text-xs text-slate-600 uppercase mt-1 line-clamp-3">
                      {ev.description}
                    </p>
                  )}
                </div>

                {/* Destinatário info */}
                <div className="p-2 bg-slate-50 rounded border border-slate-100 text-[11px] text-slate-600 space-y-1">
                  <div className="flex items-center gap-1.5 uppercase font-semibold">
                    {ev.target_mode === 'self' && <User className="w-3.5 h-3.5 text-[#2070A0]" />}
                    {ev.target_mode === 'departamento' && (
                      <Building className="w-3.5 h-3.5 text-[#2070A0]" />
                    )}
                    {ev.target_mode === 'colaborador' && (
                      <Users className="w-3.5 h-3.5 text-[#2070A0]" />
                    )}
                    <span>
                      {ev.target_mode === 'self' && 'COMPROMISSO INDIVIDUAL (PARA MIM)'}
                      {ev.target_mode === 'departamento' &&
                        `DEPARTAMENTO: ${ev.target_role || 'GERAL'}`}
                      {ev.target_mode === 'colaborador' &&
                        `COLABORADORES DIRECIONADOS (${ev.target_users?.length || 0})`}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase">
                    CRIADO POR: {ev.created_by_name || 'SISTEMA'}
                  </div>
                </div>

                {/* Botão Zoom/Teams */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div>{renderMeetingButton(ev)}</div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onSelectEvent(ev)}
                      className="h-7 px-2 text-xs uppercase font-bold text-slate-700"
                    >
                      <Edit className="w-3.5 h-3.5 mr-1" />
                      EDITAR
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDeleteEvent(ev)}
                      className="h-7 px-2 text-xs uppercase font-bold text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * MODO LISTA COMPLETA
 */
function EventsListView({
  events,
  onSelectEvent,
  onDeleteEvent,
  todayStr,
  renderMeetingButton,
  renderTypeBadge,
  renderStatusBadge,
}: Omit<ViewProps, 'selectedDate'>) {
  if (events.length === 0) {
    return (
      <Card className="border-slate-200 bg-white p-12 text-center">
        <CalendarIcon className="w-12 h-12 mx-auto text-slate-300 mb-2" />
        <p className="text-sm font-bold text-slate-600 uppercase">NENHUM COMPROMISSO ENCONTRADO</p>
        <p className="text-xs text-slate-400 uppercase mt-1">
          AJUSTE OS FILTROS DE PESQUISA OU CRIE UM NOVO COMPROMISSO.
        </p>
      </Card>
    )
  }

  return (
    <Card className="border-slate-200 overflow-hidden shadow-sm bg-white">
      <div className="divide-y divide-slate-100">
        {events.map((ev) => {
          const isToday = ev.event_date === todayStr
          const [y, m, d] = ev.event_date.split('-')
          const dateFormatted = `${d}/${m}/${y}`

          return (
            <div
              key={ev.id}
              className={`p-4 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                isToday ? 'bg-sky-50/40' : 'hover:bg-slate-50'
              }`}
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-xs bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-200">
                    {dateFormatted} — {ev.start_time} ÀS {ev.end_time}
                  </span>

                  {isToday && (
                    <Badge className="bg-[#2070A0] text-white text-[10px] uppercase font-bold">
                      HOJE
                    </Badge>
                  )}

                  {renderTypeBadge(ev.type)}
                  {renderStatusBadge && renderStatusBadge(ev.status)}
                </div>

                <h3
                  onClick={() => onSelectEvent(ev)}
                  className="text-sm font-bold text-slate-900 uppercase cursor-pointer hover:text-[#2070A0]"
                >
                  {ev.title}
                </h3>

                {ev.description && (
                  <p className="text-xs text-slate-500 uppercase line-clamp-2">{ev.description}</p>
                )}

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 uppercase pt-1">
                  <span>MARCADO POR: {ev.created_by_name || 'SISTEMA'}</span>
                  <span>•</span>
                  <span>
                    DESTINO:{' '}
                    {ev.target_mode === 'self'
                      ? 'INDIVIDUAL (PARA MIM)'
                      : ev.target_mode === 'departamento'
                        ? `DEPARTAMENTO ${ev.target_role}`
                        : `COLABORADORES (${ev.target_users?.length || 0})`}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end md:self-center">
                {renderMeetingButton(ev)}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onSelectEvent(ev)}
                  className="h-8 px-2.5 text-xs uppercase font-bold text-slate-700 border-slate-300"
                >
                  <Edit className="w-3.5 h-3.5 mr-1" />
                  EDITAR
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDeleteEvent(ev)}
                  className="h-8 w-8 p-0 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
