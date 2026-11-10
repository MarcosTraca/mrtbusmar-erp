import React, { useState, useEffect, useRef } from 'react'
import { Mic, Square, Play, Pause, Send, Paperclip, Smile, X, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface AudioRecorderProps {
  onSendAudio: (file: File, durationSeconds: number) => Promise<void>
  disabled?: boolean
}

export const AudioRecorderButton: React.FC<AudioRecorderProps> = ({ onSendAudio, disabled }) => {
  const [isRecording, setIsRecording] = useState(false)
  const [recordDuration, setRecordDuration] = useState(0)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [isPlayingPreview, setIsPlayingPreview] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const timerRef = useRef<any>(null)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioChunksRef.current = []
      setRecordDuration(0)
      setAudioBlob(null)
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
        setPreviewUrl(null)
      }

      let mimeType = 'audio/webm'
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus'
      } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
        mimeType = 'audio/ogg;codecs=opus'
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4'
      }

      const recorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data)
        }
      }

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(audioChunksRef.current, { type: mimeType })
        setAudioBlob(blob)
        const url = URL.createObjectURL(blob)
        setPreviewUrl(url)
      }

      recorder.start(100)
      setIsRecording(true)

      timerRef.current = setInterval(() => {
        setRecordDuration((prev) => prev + 1)
      }, 1000)
    } catch (err) {
      console.error('Erro ao acessar microfone:', err)
      alert('Não foi possível acessar o microfone. Verifique as permissões do navegador.')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }

  const cancelRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
    }
    if (timerRef.current) clearInterval(timerRef.current)
    setAudioBlob(null)
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      setPreviewUrl(null)
    }
    setRecordDuration(0)
  }

  const togglePreviewPlay = () => {
    if (!previewUrl) return
    if (!previewAudioRef.current) {
      const audio = new Audio(previewUrl)
      audio.onended = () => setIsPlayingPreview(false)
      previewAudioRef.current = audio
    }

    if (isPlayingPreview) {
      previewAudioRef.current.pause()
      setIsPlayingPreview(false)
    } else {
      previewAudioRef.current.play()
      setIsPlayingPreview(true)
    }
  }

  const handleConfirmSend = async () => {
    if (!audioBlob) return
    const extension = audioBlob.type.includes('mp4')
      ? 'mp4'
      : audioBlob.type.includes('ogg')
        ? 'ogg'
        : 'webm'
    const fileName = `audio_${Date.now()}.${extension}`
    const file = new File([audioBlob], fileName, { type: audioBlob.type })
    await onSendAudio(file, recordDuration || 1)
    cancelRecording()
  }

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60)
    const s = sec % 60
    return `${String(mins).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  // Visual quando não está gravando e nem tem áudio para enviar: apenas o botão de mic
  if (!isRecording && !audioBlob) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={disabled}
        onClick={startRecording}
        className="text-[#2070A0] hover:bg-[#2070A0]/10 rounded-full h-9 w-9 shrink-0"
        title="Gravar áudio (estilo WhatsApp)"
      >
        <Mic className="w-5 h-5" />
      </Button>
    )
  }

  // Visual enquanto grava
  if (isRecording) {
    return (
      <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-full animate-pulse text-red-600 text-xs font-semibold shrink-0">
        <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping" />
        <span>Gravando: {formatSeconds(recordDuration)}</span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={stopRecording}
          className="h-7 w-7 p-0 text-red-700 hover:bg-red-200 rounded-full"
          title="Parar gravação"
        >
          <Square className="w-4 h-4 fill-current" />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={cancelRecording}
          className="h-7 w-7 p-0 text-muted-foreground hover:bg-red-100 rounded-full"
          title="Cancelar gravação"
        >
          <X className="w-4 h-4" />
        </Button>
      </div>
    )
  }

  // Visual após gravar (preview pronto para enviar ou descartar)
  return (
    <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 px-2 py-1 rounded-full text-xs font-medium text-[#2070A0] shrink-0">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={togglePreviewPlay}
        className="h-7 w-7 p-0 text-[#2070A0] hover:bg-blue-100 rounded-full"
        title={isPlayingPreview ? 'Pausar áudio' : 'Ouvir prévia'}
      >
        {isPlayingPreview ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
      </Button>
      <span>Áudio ({formatSeconds(recordDuration)})</span>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={cancelRecording}
        className="h-7 w-7 p-0 text-red-500 hover:bg-red-100 rounded-full"
        title="Descartar áudio"
      >
        <X className="w-4 h-4" />
      </Button>
      <Button
        type="button"
        size="sm"
        onClick={handleConfirmSend}
        className="h-7 px-2.5 bg-[#2070A0] hover:bg-[#1a5b82] text-white rounded-full text-xs"
        title="Enviar áudio"
      >
        <Send className="w-3.5 h-3.5 mr-1" />
        Enviar
      </Button>
    </div>
  )
}

interface AudioMessagePlayerProps {
  url: string
  duration?: number
  isFromMe?: boolean
}

export const AudioPlayer: React.FC<{
  src: string
  duration?: number
  isMe?: boolean
  authorName?: string
}> = ({ src, duration, isMe }) => {
  return <AudioMessagePlayer url={src} duration={duration} isFromMe={isMe} />
}

export const AudioMessagePlayer: React.FC<AudioMessagePlayerProps> = ({
  url,
  duration,
  isFromMe,
}) => {
  const [isPlaying, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    const audio = new Audio(url)
    audioRef.current = audio

    audio.ontimeupdate = () => {
      setCurrentTime(audio.currentTime)
      if (audio.duration && !isNaN(audio.duration)) {
        setProgress((audio.currentTime / audio.duration) * 100)
      }
    }

    audio.onended = () => {
      setIsPlaying(false)
      setProgress(0)
      setCurrentTime(0)
    }

    return () => {
      audio.pause()
      audio.src = ''
    }
  }, [url])

  const togglePlay = () => {
    if (!audioRef.current) return
    if (isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
    } else {
      audioRef.current.play()
      setIsPlaying(true)
    }
  }

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60)
    const s = Math.floor(sec % 60)
    return `${String(mins).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  const displayTime = isPlaying
    ? formatSeconds(currentTime)
    : duration
      ? formatSeconds(duration)
      : '00:00'

  return (
    <div
      className={`flex items-center gap-2.5 p-2 rounded-xl min-w-[210px] max-w-[260px] ${
        isFromMe ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-800'
      }`}
    >
      <button
        type="button"
        onClick={togglePlay}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors shadow-sm ${
          isFromMe
            ? 'bg-white text-[#2070A0] hover:bg-slate-100'
            : 'bg-[#2070A0] text-white hover:bg-[#1a5b82]'
        }`}
      >
        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
      </button>

      <div className="flex-1 flex flex-col gap-1">
        <div className="relative w-full h-1.5 bg-black/20 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-150 ${isFromMe ? 'bg-white' : 'bg-[#2070A0]'}`}
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-[10px] font-mono opacity-80">
          <span className="flex items-center gap-1">
            <Volume2 className="w-2.5 h-2.5" />
            Áudio
          </span>
          <span>{displayTime}</span>
        </div>
      </div>
    </div>
  )
}
