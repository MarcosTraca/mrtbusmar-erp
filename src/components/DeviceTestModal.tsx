import React, { useEffect, useRef, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Camera, Mic, Volume2, AlertTriangle, CheckCircle2 } from 'lucide-react'

interface DeviceTestModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export const DeviceTestModal: React.FC<DeviceTestModalProps> = ({ open, onOpenChange }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const animFrameRef = useRef<number | null>(null)

  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [micLevel, setMicLevel] = useState<number>(0)
  const [cameraActive, setCameraActive] = useState(false)
  const [micActive, setMicActive] = useState(false)
  const [devicesList, setDevicesList] = useState<{ cameras: string[]; mics: string[] }>({
    cameras: [],
    mics: [],
  })

  // Para stream de mídia e recursos de áudio
  const stopMedia = () => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current)
      animFrameRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (audioContextRef.current) {
      try {
        audioContextRef.current.close()
      } catch {
        /* intentionally ignored */
      }
      audioContextRef.current = null
    }
    analyserRef.current = null
    setCameraActive(false)
    setMicActive(false)
    setMicLevel(0)
  }

  // Inicia captura de câmera e microfone
  const startMedia = async () => {
    stopMedia()
    setIsLoading(true)
    setErrorMsg(null)

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('SEU NAVEGADOR NÃO SUPORTA ACESSO A DISPOSITIVOS DE ÁUDIO E VÍDEO.')
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      })

      streamRef.current = stream

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play().catch(() => {})
      }

      setCameraActive(stream.getVideoTracks().length > 0)
      setMicActive(stream.getAudioTracks().length > 0)

      // Configura Analyser de Áudio para o medidor de volume do microfone
      const audioTracks = stream.getAudioTracks()
      if (audioTracks.length > 0) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
        const audioCtx = new AudioContextClass()
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {})
        }
        audioContextRef.current = audioCtx

        const source = audioCtx.createMediaStreamSource(stream)
        const analyser = audioCtx.createAnalyser()
        analyser.fftSize = 256
        source.connect(analyser)
        analyserRef.current = analyser

        const bufferLength = analyser.frequencyBinCount
        const dataArray = new Uint8Array(bufferLength)

        const updateMeter = () => {
          if (!analyserRef.current) return
          analyserRef.current.getByteFrequencyData(dataArray)

          let sum = 0
          for (let i = 0; i < bufferLength; i++) {
            sum += dataArray[i]
          }
          const average = sum / bufferLength
          // Normaliza de 0 a 100
          const level = Math.min(100, Math.round((average / 128) * 100))
          setMicLevel(level)

          animFrameRef.current = requestAnimationFrame(updateMeter)
        }

        updateMeter()
      }

      // Enumera dispositivos disponíveis
      try {
        const devs = await navigator.mediaDevices.enumerateDevices()
        const cameras = devs
          .filter((d) => d.kind === 'videoinput')
          .map((d, idx) => (d.label || `CÂMERA ${idx + 1}`).toUpperCase())
        const mics = devs
          .filter((d) => d.kind === 'audioinput')
          .map((d, idx) => (d.label || `MICROFONE ${idx + 1}`).toUpperCase())

        setDevicesList({ cameras, mics })
      } catch {
        /* intentionally ignored */
      }
    } catch (err: any) {
      console.error('Erro ao acessar dispositivos:', err)
      let customMsg = 'NÃO FOI POSSÍVEL ACESSAR A CÂMERA E O MICROFONE.'
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        customMsg =
          'PERMISSÃO NEGADA PELO NAVEGADOR. POR FAVOR, CLIQUE NO ÍCONE DE CADEADO NA BARRA DE ENDEREÇOS E PERMITA O ACESSO À CÂMERA E AO MICROFONE PARA ESTE SITE.'
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        customMsg = 'NENHUMA CÂMERA OU MICROFONE DETECTADO CONECTADO AO SEU COMPUTADOR.'
      } else if (err.message) {
        customMsg = String(err.message).toUpperCase()
      }
      setErrorMsg(customMsg)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (open) {
      startMedia()
    } else {
      stopMedia()
    }
    return () => {
      stopMedia()
    }
  }, [open])

  const handleClose = () => {
    stopMedia()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl bg-white border border-slate-200 p-0 overflow-hidden text-slate-800">
        <DialogHeader className="bg-[#2070A0] text-white p-4">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-white" />
            <DialogTitle className="text-base font-bold text-white uppercase tracking-wider">
              TESTAR CÂMERA E MICROFONE DO COMPUTADOR
            </DialogTitle>
          </div>
          <p className="text-xs text-white/90 uppercase mt-1">
            VERIFIQUE SE SEUS DISPOSITIVOS ESTÃO FUNCIONANDO ANTES DE INGRESSAR EM REUNIÕES VIA
            ZOOM, TEAMS OU MEET.
          </p>
        </DialogHeader>

        <div className="p-5 space-y-5">
          {errorMsg ? (
            <Alert variant="destructive" className="border-red-500 bg-red-50">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              <AlertTitle className="uppercase font-bold text-red-800">
                ACESSO AOS DISPOSITIVOS BLOQUEADO
              </AlertTitle>
              <AlertDescription className="text-xs uppercase text-red-700 leading-relaxed mt-1">
                {errorMsg}
              </AlertDescription>
            </Alert>
          ) : null}

          {/* Área de Preview de Vídeo */}
          <div className="relative aspect-video bg-slate-900 rounded-lg overflow-hidden flex items-center justify-center border border-slate-300 shadow-inner">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />

            {!cameraActive && !isLoading && !errorMsg && (
              <div className="text-center p-6 text-slate-400">
                <Camera className="w-12 h-12 mx-auto mb-2 text-slate-500 opacity-60" />
                <p className="text-xs font-semibold uppercase">
                  CÂMERA DESCONECTADA OU SEM TRANSMISSÃO
                </p>
              </div>
            )}

            {isLoading && (
              <div className="text-center p-6 text-white">
                <div className="w-8 h-8 border-3 border-white border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="text-xs font-bold uppercase tracking-wider">
                  INICIALIZANDO DISPOSITIVOS...
                </p>
              </div>
            )}

            {/* Badges de Status Flutuantes */}
            <div className="absolute top-3 left-3 flex gap-2">
              <Badge
                className={`text-[10px] uppercase font-bold ${
                  cameraActive
                    ? 'bg-emerald-600 text-white hover:bg-emerald-600'
                    : 'bg-slate-700 text-slate-300'
                }`}
              >
                <Camera className="w-3 h-3 mr-1" />
                {cameraActive ? 'CÂMERA ATIVA' : 'CÂMERA INATIVA'}
              </Badge>

              <Badge
                className={`text-[10px] uppercase font-bold ${
                  micActive
                    ? 'bg-emerald-600 text-white hover:bg-emerald-600'
                    : 'bg-slate-700 text-slate-300'
                }`}
              >
                <Mic className="w-3 h-3 mr-1" />
                {micActive ? 'MICROFONE CONECTADO' : 'MICROFONE INATIVO'}
              </Badge>
            </div>
          </div>

          {/* Teste do Microfone (VU Meter) */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-700 flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-[#2070A0]" />
                NÍVEL DE CAPTAÇÃO DO MICROFONE:
              </span>
              <span className="text-xs font-mono font-bold text-[#2070A0]">{micLevel}%</span>
            </div>

            {/* Barra de volume com gradiente */}
            <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full transition-all duration-75 ${
                  micLevel > 75 ? 'bg-red-500' : micLevel > 40 ? 'bg-amber-500' : 'bg-[#2070A0]'
                }`}
                style={{ width: `${micLevel}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 uppercase">
              FALE ALGO NO SEU MICROFONE. SE A BARRA SE MOVER, SEU ÁUDIO ESTÁ FUNCIONANDO
              PERFEITAMENTE.
            </p>
          </div>

          {/* Dispositivos Identificados */}
          {(devicesList.cameras.length > 0 || devicesList.mics.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="border border-slate-200 rounded p-2.5 bg-white">
                <span className="font-bold text-slate-600 uppercase block mb-1">
                  CÂMERAS ENCONTRADAS:
                </span>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-700 font-mono text-[11px]">
                  {devicesList.cameras.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
              <div className="border border-slate-200 rounded p-2.5 bg-white">
                <span className="font-bold text-slate-600 uppercase block mb-1">
                  MICROFONES ENCONTRADOS:
                </span>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-700 font-mono text-[11px]">
                  {devicesList.mics.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="bg-slate-100 p-3 flex sm:justify-between items-center gap-2 border-t border-slate-200">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 uppercase">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>DISPOSITIVOS LIBERADOS SOMENTE LOCALMENTE</span>
          </div>

          <div className="flex gap-2">
            {errorMsg && (
              <Button
                type="button"
                variant="outline"
                onClick={startMedia}
                className="uppercase text-xs font-bold border-slate-300"
              >
                TENTAR NOVAMENTE
              </Button>
            )}
            <Button
              type="button"
              onClick={handleClose}
              className="bg-[#2070A0] hover:bg-[#185b84] text-white uppercase text-xs font-bold"
            >
              ENCERRAR TESTE
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
