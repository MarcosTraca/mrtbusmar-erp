import React, { useState, useEffect, useRef } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import {
  Calendar,
  Video,
  Clock,
  User,
  Building,
  Users,
  AlertCircle,
  Search,
  Check,
  Trash2,
  Mic,
  MicOff,
} from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import type {
  AgendaEvent,
  AgendaEventFormData,
  AgendaEventType,
  AgendaEventStatus,
  AgendaTargetMode,
} from '@/services/agenda'
import {
  AGENDA_EVENT_TYPES,
  AGENDA_STATUS_OPTIONS,
  normalizeMeetingUrl,
  getLocalTodayStr,
} from '@/services/agenda'
import { CANONICAL_ROLES } from '@/services/rolePermissions'

interface AgendaEventFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (data: AgendaEventFormData, id?: string) => Promise<void>
  onDelete?: (event: AgendaEvent) => Promise<void> | void
  initialEvent?: AgendaEvent | null
  currentUserId?: string
}

interface UserOption {
  id: string
  name: string
  email: string
}

export const AgendaEventFormModal: React.FC<AgendaEventFormModalProps> = ({
  open,
  onOpenChange,
  onSave,
  onDelete,
  initialEvent,
  currentUserId,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [usersList, setUsersList] = useState<UserOption[]>([])
  const [userSearch, setUserSearch] = useState('')

  const todayStr = getLocalTodayStr()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [eventDate, setEventDate] = useState(todayStr)
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('10:00')
  const [type, setType] = useState<AgendaEventType>('reunião')
  const [status, setStatus] = useState<AgendaEventStatus>('agendado')
  const [videoLink, setVideoLink] = useState('')
  const [targetMode, setTargetMode] = useState<AgendaTargetMode>('self')
  const [targetRole, setTargetRole] = useState<string>('COMERCIAL')
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])
  const [repeatWeekly, setRepeatWeekly] = useState(false)

  // Ditado por voz (Web Speech API)
  const [isRecordingDesc, setIsRecordingDesc] = useState(false)
  const [voiceSupported, setVoiceSupported] = useState(true)
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRec) {
      setVoiceSupported(false)
    }
  }, [])

  const startVoiceDictation = () => {
    setVoiceError(null)
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRec) {
      setVoiceSupported(false)
      alert(
        'RECONHECIMENTO DE VOZ NÃO É SUPORTADO NESTE NAVEGADOR. UTILIZE O GOOGLE CHROME OU MICROSOFT EDGE.',
      )
      return
    }

    try {
      if (recognitionRef.current) {
        recognitionRef.current.abort()
      }

      const rec = new SpeechRec()
      rec.lang = 'pt-BR'
      rec.continuous = true
      rec.interimResults = false
      rec.maxAlternatives = 1

      rec.onstart = () => {
        setIsRecordingDesc(true)
        setVoiceError(null)
      }

      rec.onresult = (event: any) => {
        let transcript = ''
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            transcript += event.results[i][0].transcript
          }
        }
        if (transcript.trim()) {
          const upper = transcript.trim().toUpperCase()
          setDescription((prev) => (prev ? `${prev} ${upper}` : upper))
        }
      }

      rec.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error)
        setIsRecordingDesc(false)
        if (event.error === 'not-allowed') {
          setVoiceError('PERMISSÃO DE MICROFONE NEGADA NO NAVEGADOR.')
          alert(
            'PERMISSÃO DE MICROFONE NEGADA. CLIQUE NO ÍCONE DE CADEADO NA BARRA DE ENDEREÇOS E PERMITA O ACESSO AO MICROFONE.',
          )
        } else if (event.error === 'no-speech') {
          setVoiceError('NENHUMA FALA DETECTADA.')
        } else {
          setVoiceError(`ERRO AO CAPTURAR ÁUDIO: ${String(event.error).toUpperCase()}`)
        }
      }

      rec.onend = () => {
        setIsRecordingDesc(false)
      }

      recognitionRef.current = rec
      rec.start()
    } catch (err: any) {
      console.error('Falha ao iniciar reconhecimento de voz:', err)
      setIsRecordingDesc(false)
      setVoiceError(err?.message?.toUpperCase() || 'ERRO AO INICIAR MICROFONE.')
    }
  }

  const stopVoiceDictation = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        /* intentionally ignored */
      }
    }
    setIsRecordingDesc(false)
  }

  // Cleanup de gravação ao fechar modal
  useEffect(() => {
    if (!open && recognitionRef.current) {
      try {
        recognitionRef.current.abort()
      } catch {
        /* intentionally ignored */
      }
      setIsRecordingDesc(false)
    }
  }, [open])

  // Exclusão de compromisso com confirmação
  const handleDelete = async () => {
    if (!initialEvent || !onDelete) return
    if (!window.confirm(`DESEJA REALMENTE EXCLUIR O COMPROMISSO "${initialEvent.title}"?`)) {
      return
    }

    setIsDeleting(true)
    try {
      await onDelete(initialEvent)
      onOpenChange(false)
    } catch (err: any) {
      console.error('Erro ao excluir compromisso:', err)
      alert(`ERRO AO EXCLUIR COMPROMISSO: ${err?.message || 'TENTE NOVAMENTE.'}`)
    } finally {
      setIsDeleting(false)
    }
  }

  // Carrega lista de usuários para seleção de colaboradores
  useEffect(() => {
    let active = true
    const loadUsers = async () => {
      try {
        const records = await pb.collection('users').getFullList({
          sort: 'name',
          fields: 'id,name,email',
        })
        if (active) {
          setUsersList(
            records.map((r: any) => ({
              id: r.id,
              name: (r.name || r.email.split('@')[0] || 'SEM NOME').toUpperCase(),
              email: (r.email || '').toLowerCase(),
            })),
          )
        }
      } catch (err) {
        console.warn('Erro ao carregar usuários:', err)
      }
    }
    loadUsers()
    return () => {
      active = false
    }
  }, [])

  // Inicializa dados ao abrir modal
  useEffect(() => {
    if (initialEvent) {
      setTitle(initialEvent.title || '')
      setDescription(initialEvent.description || '')
      setEventDate(initialEvent.event_date || todayStr)
      setStartTime(initialEvent.start_time || '09:00')
      setEndTime(initialEvent.end_time || '10:00')
      setType(initialEvent.type || 'reunião')
      setStatus(initialEvent.status || 'agendado')
      setVideoLink(initialEvent.video_link || '')
      setTargetMode(initialEvent.target_mode || 'self')
      setTargetRole(initialEvent.target_role || 'COMERCIAL')
      setSelectedUserIds(initialEvent.target_users || [])
      setRepeatWeekly(Boolean(initialEvent.repeat_weekly))
    } else {
      setTitle('')
      setDescription('')
      setEventDate(todayStr)
      setStartTime('09:00')
      setEndTime('10:00')
      setType('reunião')
      setStatus('agendado')
      setVideoLink('')
      setTargetMode('self')
      setTargetRole('COMERCIAL')
      setSelectedUserIds([])
      setRepeatWeekly(false)
    }
    setUserSearch('')
  }, [initialEvent, open, todayStr])

  const toggleUserSelection = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      alert('POR FAVOR, INFORME O TÍTULO DO COMPROMISSO.')
      return
    }

    if (!eventDate || !startTime || !endTime) {
      alert('POR FAVOR, PREENCHA A DATA E OS HORÁRIOS.')
      return
    }

    if (targetMode === 'colaborador' && selectedUserIds.length === 0) {
      alert('POR FAVOR, SELECIONE AO MENOS UM COLABORADOR DESTINATÁRIO.')
      return
    }

    setIsSubmitting(true)
    try {
      const formData: AgendaEventFormData = {
        title: title.trim().toUpperCase(),
        description: description.trim().toUpperCase(),
        event_date: eventDate,
        start_time: startTime,
        end_time: endTime,
        type,
        status,
        video_link: videoLink ? normalizeMeetingUrl(videoLink) : '',
        target_mode: targetMode,
        target_role: targetMode === 'departamento' ? targetRole : '',
        target_users: targetMode === 'colaborador' ? selectedUserIds : [],
        repeat_weekly: repeatWeekly,
      }

      await onSave(formData, initialEvent?.id)
      onOpenChange(false)
    } catch (err: any) {
      console.error('Erro ao salvar compromisso:', err)
      alert(`ERRO AO SALVAR COMPROMISSO: ${err?.message || 'TENTE NOVAMENTE.'}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  const filteredUsers = usersList.filter(
    (u) =>
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()),
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-4xl bg-white border border-slate-200 p-0 overflow-hidden flex flex-col text-slate-800 h-[92vh]">
        <DialogHeader className="bg-[#2070A0] text-white p-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-white" />
            <DialogTitle className="text-base font-bold text-white uppercase tracking-wider">
              {initialEvent
                ? 'EDITAR COMPROMISSO NA AGENDA'
                : 'NOVO COMPROMISSO NA AGENDA CORPORATIVA'}
            </DialogTitle>
          </div>
          <p className="text-xs text-white/90 uppercase mt-1">
            AGENDAMENTO CORPORATIVO, SALAS VIRTUAIS (ZOOM/TEAMS) E ENVIO AUTOMÁTICO DE NOTIFICAÇÃO
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 flex-1 overflow-y-auto">
          {/* Título do Evento */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold uppercase text-slate-700">
              TÍTULO DO COMPROMISSO <span className="text-red-500">*</span>
            </Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="EX: REUNIÃO DE ALINHAMENTO COM DIRETORIA"
              className="uppercase font-semibold text-xs border-slate-300 focus:border-[#2070A0]"
              required
            />
          </div>

          {/* Data, Horário de Início e Término */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-slate-700 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#2070A0]" />
                DATA <span className="text-red-500">*</span>
              </Label>
              <Input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="text-xs border-slate-300 focus:border-[#2070A0]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-slate-700 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#2070A0]" />
                INÍCIO <span className="text-red-500">*</span>
              </Label>
              <Input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="text-xs border-slate-300 focus:border-[#2070A0]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-slate-700 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#2070A0]" />
                TÉRMINO <span className="text-red-500">*</span>
              </Label>
              <Input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="text-xs border-slate-300 focus:border-[#2070A0]"
                required
              />
            </div>
          </div>

          {/* Tipo e Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-slate-700">TIPO DE EVENTO</Label>
              <Select value={type} onValueChange={(val: AgendaEventType) => setType(val)}>
                <SelectTrigger className="text-xs uppercase border-slate-300 focus:border-[#2070A0]">
                  <SelectValue placeholder="SELECIONE O TIPO" />
                </SelectTrigger>
                <SelectContent>
                  {AGENDA_EVENT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value} className="text-xs uppercase">
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-slate-700">STATUS</Label>
              <Select value={status} onValueChange={(val: AgendaEventStatus) => setStatus(val)}>
                <SelectTrigger className="text-xs uppercase border-slate-300 focus:border-[#2070A0]">
                  <SelectValue placeholder="SELECIONE O STATUS" />
                </SelectTrigger>
                <SelectContent>
                  {AGENDA_STATUS_OPTIONS.map((s) => (
                    <SelectItem key={s.value} value={s.value} className="text-xs uppercase">
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* DESTINATÁRIO (MODOS: SELF / DEPARTAMENTO / COLABORADOR) */}
          <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50 space-y-3">
            <Label className="text-xs font-bold uppercase text-slate-800 block">
              PARA QUEM É ESTE COMPROMISSO? <span className="text-red-500">*</span>
            </Label>

            <RadioGroup
              value={targetMode}
              onValueChange={(val: AgendaTargetMode) => setTargetMode(val)}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              <div
                className={`flex items-center space-x-2 border p-2.5 rounded cursor-pointer transition-all ${
                  targetMode === 'self'
                    ? 'border-[#2070A0] bg-sky-50 font-bold'
                    : 'border-slate-200 bg-white'
                }`}
                onClick={() => setTargetMode('self')}
              >
                <RadioGroupItem value="self" id="mode-self" />
                <Label
                  htmlFor="mode-self"
                  className="text-xs uppercase cursor-pointer flex items-center gap-1.5"
                >
                  <User className="w-3.5 h-3.5 text-[#2070A0]" />
                  PARA MIM
                </Label>
              </div>

              <div
                className={`flex items-center space-x-2 border p-2.5 rounded cursor-pointer transition-all ${
                  targetMode === 'departamento'
                    ? 'border-[#2070A0] bg-sky-50 font-bold'
                    : 'border-slate-200 bg-white'
                }`}
                onClick={() => setTargetMode('departamento')}
              >
                <RadioGroupItem value="departamento" id="mode-dept" />
                <Label
                  htmlFor="mode-dept"
                  className="text-xs uppercase cursor-pointer flex items-center gap-1.5"
                >
                  <Building className="w-3.5 h-3.5 text-[#2070A0]" />
                  DEPARTAMENTO
                </Label>
              </div>

              <div
                className={`flex items-center space-x-2 border p-2.5 rounded cursor-pointer transition-all ${
                  targetMode === 'colaborador'
                    ? 'border-[#2070A0] bg-sky-50 font-bold'
                    : 'border-slate-200 bg-white'
                }`}
                onClick={() => setTargetMode('colaborador')}
              >
                <RadioGroupItem value="colaborador" id="mode-collab" />
                <Label
                  htmlFor="mode-collab"
                  className="text-xs uppercase cursor-pointer flex items-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5 text-[#2070A0]" />
                  COLABORADOR(ES)
                </Label>
              </div>
            </RadioGroup>

            {/* SE DEPARTAMENTO: SELECIONA CARGO */}
            {targetMode === 'departamento' && (
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <Label className="text-xs font-bold uppercase text-slate-700">
                  SELECIONE O DEPARTAMENTO / CARGO ALVO:
                </Label>
                <Select value={targetRole} onValueChange={setTargetRole}>
                  <SelectTrigger className="text-xs uppercase border-slate-300 bg-white">
                    <SelectValue placeholder="SELECIONE O CARGO" />
                  </SelectTrigger>
                  <SelectContent>
                    {CANONICAL_ROLES.map((role) => (
                      <SelectItem key={role} value={role} className="text-xs uppercase">
                        DEPARTAMENTO {role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-slate-500 uppercase">
                  TODOS OS COLABORADORES VINCULADOS A ESTE CARGO VERÃO ESTE COMPROMISSO EM SUAS
                  AGENDAS E RECEBERÃO E-MAIL.
                </p>
              </div>
            )}

            {/* SE COLABORADOR: BUSCA E SELEÇÃO MÚLTIPLA */}
            {targetMode === 'colaborador' && (
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold uppercase text-slate-700">
                    SELECIONE OS COLABORADORES ({selectedUserIds.length} SELECIONADOS):
                  </Label>
                  {selectedUserIds.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedUserIds([])}
                      className="text-[10px] uppercase text-red-600 h-6 px-1.5"
                    >
                      LIMPAR SELEÇÃO
                    </Button>
                  )}
                </div>

                <Input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="DIGITE PARA FILTRAR POR NOME OU E-MAIL..."
                  className="text-xs border-slate-300 bg-white"
                />

                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded bg-white p-2 divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <p className="text-center py-4 text-xs text-slate-400 uppercase">
                      NENHUM COLABORADOR ENCONTRADO
                    </p>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSelected = selectedUserIds.includes(u.id)
                      return (
                        <div
                          key={u.id}
                          onClick={() => toggleUserSelection(u.id)}
                          className={`flex items-center justify-between p-2 rounded cursor-pointer transition-colors ${
                            isSelected ? 'bg-sky-50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => toggleUserSelection(u.id)}
                            />
                            <div>
                              <span className="text-xs font-bold text-slate-800 uppercase block leading-tight">
                                {u.name}
                              </span>
                              <span className="text-[11px] text-slate-500 font-mono lowercase block">
                                {u.email}
                              </span>
                            </div>
                          </div>
                          {isSelected && (
                            <Badge className="bg-[#2070A0] text-white text-[9px] uppercase px-1.5 py-0">
                              MARCADO
                            </Badge>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* LINK DA REUNIÃO (ZOOM/TEAMS/MEET) */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold uppercase text-slate-700 flex items-center gap-1.5">
              <Video className="w-4 h-4 text-[#2070A0]" />
              LINK DA REUNIÃO (ZOOM / TEAMS / GOOGLE MEET)
            </Label>
            <Input
              value={videoLink}
              onChange={(e) => setVideoLink(e.target.value)}
              placeholder="COLE AQUI O LINK DA REUNIÃO: HTTPS://ZOOM.US/J/... OU TEAMS.MICROSOFT.COM/..."
              className="text-xs font-mono border-slate-300 focus:border-[#2070A0]"
            />
            <p className="text-[11px] text-slate-500 uppercase flex items-center gap-1">
              <AlertCircle className="w-3 h-3 text-[#2070A0]" />
              QUANDO INFORMADO, O BOTÃO "ENTRAR NA REUNIÃO" FICARÁ DISPONÍVEL NA AGENDA E NO E-MAIL
              ENVIADO.
            </p>
          </div>

          {/* Descrição / Pauta com Ditado por Voz */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-bold uppercase text-slate-700">
                DESCRIÇÃO / PAUTA DO COMPROMISSO
              </Label>

              {/* Botão de gravação / ditado por voz */}
              {voiceSupported && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={isRecordingDesc ? stopVoiceDictation : startVoiceDictation}
                  className={`h-7 px-2.5 text-[11px] font-bold uppercase transition-all flex items-center gap-1.5 ${
                    isRecordingDesc
                      ? 'bg-red-500 hover:bg-red-600 text-white border-red-600 animate-pulse shadow-sm'
                      : 'border-slate-300 text-slate-700 hover:text-[#2070A0] hover:border-[#2070A0]'
                  }`}
                  title={
                    isRecordingDesc
                      ? 'CLIQUE PARA PARAR O DITADO POR VOZ'
                      : 'CLIQUE PARA DITAR A DESCRIÇÃO POR VOZ'
                  }
                >
                  {isRecordingDesc ? (
                    <>
                      <MicOff className="w-3.5 h-3.5 text-white animate-spin" />
                      <span>GRAVANDO... CLIQUE PARA PARAR</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 text-[#2070A0]" />
                      <span>DITAR POR VOZ</span>
                    </>
                  )}
                </Button>
              )}
            </div>

            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="PAUTA DA REUNIÃO, DOCUMENTOS NECESSÁRIOS OU DITE POR VOZ CLICANDO NO BOTÃO ACIMA..."
              rows={4}
              className="uppercase text-xs border-slate-300 focus:border-[#2070A0]"
            />

            {voiceError && (
              <p className="text-[11px] text-red-600 font-bold uppercase flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                {voiceError}
              </p>
            )}

            {isRecordingDesc && (
              <div className="p-2 bg-red-50 border border-red-200 rounded text-red-800 text-[11px] font-bold uppercase flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping" />
                <span>
                  MICROFONE ATIVO: FALE COM CLAREZA, SUA FALA SERÁ CONVERTIDA EM TEXTO NESTE CAMPO.
                </span>
              </div>
            )}
          </div>

          {/* Repetição semanal (Melhoria aceita) */}
          <div className="flex items-center space-x-2 pt-1">
            <Checkbox
              id="repeat_weekly"
              checked={repeatWeekly}
              onCheckedChange={(checked) => setRepeatWeekly(Boolean(checked))}
            />
            <Label
              htmlFor="repeat_weekly"
              className="text-xs uppercase font-semibold text-slate-700 cursor-pointer"
            >
              REPETIR SEMANALMENTE ESTE COMPROMISSO
            </Label>
          </div>
        </form>

        <DialogFooter className="bg-slate-100 p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 border-t border-slate-200 flex-shrink-0">
          <div>
            {initialEvent && onDelete && (
              <Button
                type="button"
                variant="destructive"
                onClick={handleDelete}
                disabled={isSubmitting || isDeleting}
                className="w-full sm:w-auto uppercase text-xs font-bold bg-red-600 hover:bg-red-700 text-white flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isDeleting ? 'EXCLUINDO...' : 'EXCLUIR COMPROMISSO'}
              </Button>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="uppercase text-xs font-bold border-slate-300"
              disabled={isSubmitting || isDeleting}
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              onClick={handleSubmit}
              className="bg-[#2070A0] hover:bg-[#185b84] text-white uppercase text-xs font-bold shadow-sm"
              disabled={isSubmitting || isDeleting}
            >
              {isSubmitting
                ? 'SALVANDO...'
                : initialEvent
                  ? 'ATUALIZAR COMPROMISSO'
                  : 'CRIAR COMPROMISSO'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
