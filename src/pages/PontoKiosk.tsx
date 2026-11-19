import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Clock,
  Building2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Delete,
  Shield,
  Coffee,
  LogIn,
  LogOut,
  ChevronRight,
  ArrowLeft,
  Calendar,
  Lock,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  getKioskColaboradores,
  registrarPontoKiosk,
  type KioskColaboradorItem,
} from '@/services/timeTracking'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import { toast } from '@/hooks/use-toast'

const STORAGE_KIOSK_UNIDADE_KEY = 'mrt_ponto_kiosk_unidade'

export function PontoKiosk() {
  const navigate = useNavigate()
  const [unidade, setUnidade] = useState<'MATRIZ' | 'FILIAL'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KIOSK_UNIDADE_KEY)
      if (saved === 'FILIAL') return 'FILIAL'
    } catch {
      /* intentionally ignored */
    }
    return 'MATRIZ'
  })

  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const [logoLoadFailed, setLogoLoadFailed] = useState(false)

  const [colaboradores, setColaboradores] = useState<KioskColaboradorItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [nowClock, setNowClock] = useState<Date>(new Date())

  // Modal de digitação de PIN
  const [selectedCollab, setSelectedCollab] = useState<KioskColaboradorItem | null>(null)
  const [pinDigits, setPinDigits] = useState<string>('')
  const [submittingPin, setSubmittingPin] = useState(false)

  // Feedback do último registro
  const [lastFeedback, setLastFeedback] = useState<{
    type: 'success' | 'error'
    title: string
    message: string
    timestamp: string
    exactReturnTime?: string
    remainingMinutes?: number
  } | null>(null)

  // Salva unidade no localStorage
  const handleSelectUnidade = (u: 'MATRIZ' | 'FILIAL') => {
    setUnidade(u)
    try {
      localStorage.setItem(STORAGE_KIOSK_UNIDADE_KEY, u)
    } catch {
      /* intentionally ignored */
    }
  }

  // Carrega logo e dados da empresa
  useEffect(() => {
    getCompanyProfile()
      .then((p) => {
        if (p) {
          setCompanyProfile(p)
          const url = getCompanyLogoUrl(p)
          setLogoUrl(url)
        }
      })
      .catch(() => {})
  }, [])

  // Relógio do quiosque em tempo real
  useEffect(() => {
    const timer = setInterval(() => {
      setNowClock(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  // Carrega colaboradores da unidade selecionada
  const loadKioskData = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true)
      try {
        const res = await getKioskColaboradores(unidade)
        if (res && res.colaboradores) {
          setColaboradores(res.colaboradores)
        }
      } catch (err: any) {
        toast({
          title: 'ERRO AO ATUALIZAR LISTA',
          description: (err?.message || 'FALHA DE CONEXÃO COM O SERVIDOR.').toUpperCase(),
          variant: 'destructive',
        })
      } finally {
        setLoading(false)
        if (isManual) setRefreshing(false)
      }
    },
    [unidade],
  )

  useEffect(() => {
    loadKioskData()
    // Auto-refresh suave a cada 30 segundos
    const interval = setInterval(() => {
      loadKioskData()
    }, 30000)
    return () => clearInterval(interval)
  }, [loadKioskData])

  // Abre modal de PIN
  const handleOpenPin = (collab: KioskColaboradorItem) => {
    setSelectedCollab(collab)
    setPinDigits('')
    setLastFeedback(null)
  }

  // Teclado numérico virtual
  const handleKeyPress = (num: string) => {
    if (pinDigits.length < 6) {
      setPinDigits((prev) => prev + num)
    }
  }

  const handleDeleteDigit = () => {
    setPinDigits((prev) => prev.slice(0, -1))
  }

  const handleClearDigits = () => {
    setPinDigits('')
  }

  // Confirmação de marcação com o PIN
  const handleConfirmPin = async () => {
    if (!selectedCollab) return
    if (!pinDigits || pinDigits.length < 4) {
      toast({
        title: 'PIN INCOMPLETO',
        description: 'DIGITE O PIN COMPLETO DE 4 A 6 NÚMEROS.',
        variant: 'destructive',
      })
      return
    }

    setSubmittingPin(true)
    try {
      const res = await registrarPontoKiosk({
        sellerId: selectedCollab.id,
        pin: pinDigits,
        kioskUnidade: unidade,
      })

      const nowTimeStr = nowClock.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
      setLastFeedback({
        type: 'success',
        title: `${res.eventLabel} REGISTRADA COM SUCESSO!`,
        message:
          res.message || `${res.eventLabel} REGISTRADA ÀS ${res.time} PARA ${selectedCollab.name}.`,
        timestamp: nowTimeStr,
      })

      toast({
        title: `${res.eventLabel} CONFIRMADA`,
        description: res.message,
      })

      // [0.0.831] Fluxo pós-login do PRODUÇÃO: se o colaborador logou e caiu
      // aqui pelo fluxo "PIN primeiro, painel depois", a batida confirmada
      // redireciona AUTOMATICAMENTE para o /painel após o feedback curto.
      const redirectToPainel =
        typeof sessionStorage !== 'undefined' &&
        sessionStorage.getItem('mrt_pos_login_ponto') === '1'

      // Limpa e fecha modal após curto feedback
      setTimeout(() => {
        setSelectedCollab(null)
        setPinDigits('')
        loadKioskData()
        if (redirectToPainel) {
          sessionStorage.removeItem('mrt_pos_login_ponto')
          navigate('/painel', { replace: true })
        }
      }, 1800)
    } catch (err: any) {
      const nowTimeStr = nowClock.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
      const errorMsg = (err?.message || 'PIN INCORRETO OU FORA DA JANELA PERMITIDA.').toUpperCase()

      setLastFeedback({
        type: 'error',
        title: 'MARCAÇÃO RECUSADA',
        message: errorMsg,
        timestamp: nowTimeStr,
        exactReturnTime: err?.exactReturnTime,
        remainingMinutes: err?.remainingMinutes,
      })

      toast({
        title: 'MARCAÇÃO RECUSADA',
        description: errorMsg,
        variant: 'destructive',
      })

      setPinDigits('')
    } finally {
      setSubmittingPin(false)
    }
  }

  // Suporte a teclado físico quando modal está aberto
  useEffect(() => {
    if (!selectedCollab) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault()
        handleKeyPress(e.key)
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        handleDeleteDigit()
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (pinDigits.length >= 4) {
          handleConfirmPin()
        }
      } else if (e.key === 'Escape') {
        e.preventDefault()
        setSelectedCollab(null)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedCollab, pinDigits])

  const formattedDate = useMemo(() => {
    return nowClock
      .toLocaleDateString('pt-BR', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
      .toUpperCase()
  }, [nowClock])

  const formattedTime = useMemo(() => {
    return nowClock.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }, [nowClock])

  return (
    <div className="min-h-screen bg-[#F2F7FA] text-[#1B2A38] flex flex-col justify-between selection:bg-[#2070A0] selection:text-white">
      {/* ========================================================================= */}
      {/* TOPO: LOGO DA EMPRESA, RELÓGIO OFICIAL E SELETOR DE UNIDADE DO COMPUTADOR  */}
      {/* ========================================================================= */}
      <header className="bg-white border-b border-[#D6E3EE] shadow-xs px-4 sm:px-8 py-3.5 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          {/* Logo da MRT Busmar ou Fallback Tipográfico */}
          <div className="flex items-center gap-3">
            {logoUrl && !logoLoadFailed ? (
              <img
                src={logoUrl}
                alt="MRT BUSMAR"
                onError={() => setLogoLoadFailed(true)}
                className="h-10 sm:h-12 max-w-[180px] sm:max-w-[220px] object-contain"
              />
            ) : (
              <div className="flex items-center gap-2">
                <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-2xl bg-[#2070A0] text-white flex items-center justify-center font-serif italic font-bold text-lg sm:text-xl shadow-xs">
                  MRT
                </div>
                <div>
                  <h1 className="font-serif italic font-extrabold text-base sm:text-xl tracking-tight text-[#1B2A38] uppercase leading-tight">
                    MRT BUSMAR
                  </h1>
                  <span className="text-[10px] sm:text-[11px] font-bold text-[#2070A0] uppercase tracking-wider block">
                    PONTO DA PRODUÇÃO
                  </span>
                </div>
              </div>
            )}

            <div className="hidden md:block h-8 w-px bg-[#D6E3EE] ml-2" />
            <div className="hidden md:block">
              <span className="text-[10px] font-bold text-[#5A6D80] uppercase block">
                COMPUTADOR COMPARTILHADO DA FÁBRICA
              </span>
              <span className="text-xs font-semibold text-[#2070A0] uppercase">
                MARCAÇÃO RÁPIDA POR PIN PESSOAL
              </span>
            </div>
          </div>

          {/* Relógio em Tempo Real e Data */}
          <div className="flex items-center gap-3 bg-[#F2F7FA] px-4 py-2 rounded-2xl border border-[#D6E3EE]">
            <Clock className="h-6 w-6 text-[#2070A0] animate-pulse" />
            <div>
              <div className="font-mono text-xl sm:text-2xl font-black text-[#1B2A38] tracking-tight leading-none">
                {formattedTime}
              </div>
              <div className="text-[10px] sm:text-[10.5px] font-bold text-[#5A6D80] uppercase leading-tight mt-0.5">
                {formattedDate}
              </div>
            </div>
          </div>

          {/* Seletor da Unidade do Computador (MATRIZ / FILIAL) */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-[#5A6D80] uppercase hidden sm:inline">
              UNIDADE:
            </span>
            <div className="inline-flex rounded-2xl p-1 bg-[#E5EFF6] border border-[#C2D7E8]">
              <button
                type="button"
                onClick={() => handleSelectUnidade('MATRIZ')}
                className={`px-3 sm:px-4 py-1.5 rounded-xl font-bold text-xs uppercase transition-all flex items-center gap-1.5 ${
                  unidade === 'MATRIZ'
                    ? 'bg-[#2070A0] text-white shadow-xs'
                    : 'text-[#1B5E86] hover:text-[#1B2A38]'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>MATRIZ</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectUnidade('FILIAL')}
                className={`px-3 sm:px-4 py-1.5 rounded-xl font-bold text-xs uppercase transition-all flex items-center gap-1.5 ${
                  unidade === 'FILIAL'
                    ? 'bg-[#B45309] text-white shadow-xs'
                    : 'text-[#B45309] hover:text-[#1B2A38]'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>FILIAL</span>
              </button>
            </div>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => loadKioskData(true)}
              disabled={refreshing}
              className="h-10 w-10 rounded-2xl border-[#D6E3EE] bg-white text-[#2070A0] hover:bg-[#E5EFF6] shadow-2xs"
              title="ATUALIZAR DADOS"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* CORPO PRINCIPAL: LISTA DE COLABORADORES E RESUMO DO DIA                   */}
      {/* ========================================================================= */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-6 flex-1 space-y-6">
        {/* Banner de Feedback Global */}
        {lastFeedback && (
          <div
            className={`p-4 sm:p-5 rounded-3xl border shadow-sm transition-all flex items-start gap-3.5 ${
              lastFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-red-50 border-red-300 text-red-950'
            }`}
          >
            {lastFeedback.type === 'success' ? (
              <CheckCircle2 className="h-7 w-7 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-7 w-7 text-red-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="font-bold text-sm sm:text-base uppercase tracking-tight">
                  {lastFeedback.title}
                </h3>
                <span className="font-mono text-xs font-bold uppercase opacity-80">
                  {lastFeedback.timestamp}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-semibold uppercase leading-snug">
                {lastFeedback.message}
              </p>
              {lastFeedback.exactReturnTime && (
                <div className="inline-block mt-1 px-3 py-1 rounded-xl bg-red-100 text-red-900 font-black text-xs uppercase border border-red-200">
                  HORÁRIO DE RETORNO DO ALMOÇO LIBERADO: {lastFeedback.exactReturnTime}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Cabeçalho da Seção */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#D6E3EE]">
          <div>
            <h2 className="font-serif italic font-black text-lg sm:text-2xl text-[#1B2A38] uppercase">
              SELECIONE SEU NOME PARA MARCAR O PONTO
            </h2>
            <p className="text-xs text-[#5A6D80] uppercase font-semibold">
              UNIDADE ATUAL: {unidade} • TOQUE OU CLIQUE NO SEU NOME E DIGITE SEU PIN PESSOAL
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-white text-[#2070A0] font-bold text-xs uppercase border border-[#D6E3EE] shadow-2xs">
            {colaboradores.length} COLABORADOR(ES) NA PRODUÇÃO
          </span>
        </div>

        {/* Grade de Colaboradores (Cards Grandes para Toque Fácil) */}
        {loading ? (
          <div className="py-24 text-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#2070A0] border-t-transparent mx-auto mb-3" />
            <p className="text-xs font-bold text-[#5A6D80] uppercase">
              CARREGANDO COLABORADORES DA PRODUÇÃO...
            </p>
          </div>
        ) : colaboradores.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-[#D6E3EE] shadow-xs max-w-xl mx-auto space-y-3">
            <Shield className="h-12 w-12 text-[#2070A0] mx-auto" />
            <h3 className="font-serif italic font-bold text-lg uppercase text-[#1B2A38]">
              NENHUM COLABORADOR DA PRODUÇÃO LOCALIZADO NA {unidade}
            </h3>
            <p className="text-xs text-[#5A6D80] uppercase">
              CADASTRE OU CONFIGURE OS COLABORADORES COM UNIDADE {unidade} EM &quot;CREDENCIAIS DE
              COLABORADORES&quot; NO SISTEMA ADMINISTRATIVO.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {colaboradores.map((collab) => {
              const today = collab.today
              const hasE1 = Boolean(today?.entry_1)
              const hasS1 = Boolean(today?.exit_1)
              const hasE2 = Boolean(today?.entry_2)
              const hasS2 = Boolean(today?.exit_2)

              // Próxima ação esperada
              let nextActionLabel = 'MARCAR ENTRADA'
              let nextActionColor = 'bg-sky-600 text-white'
              if (!hasE1) {
                nextActionLabel = '1ª BATIDA — ENTRADA'
                nextActionColor = 'bg-sky-600 text-white'
              } else if (!hasS1) {
                nextActionLabel = '2ª BATIDA — SAÍDA ALMOÇO'
                nextActionColor = 'bg-amber-600 text-white'
              } else if (!hasE2) {
                nextActionLabel = '3ª BATIDA — VOLTA ALMOÇO'
                nextActionColor = 'bg-[#2070A0] text-white'
              } else if (!hasS2) {
                nextActionLabel = '4ª BATIDA — SAÍDA FINAL'
                nextActionColor = 'bg-[#1B5E86] text-white'
              } else {
                nextActionLabel = 'JORNADA CONCLUÍDA'
                nextActionColor = 'bg-gray-400 text-white'
              }

              return (
                <div
                  key={collab.id}
                  onClick={() => handleOpenPin(collab)}
                  className="bg-white rounded-3xl p-5 border-2 border-[#D6E3EE] shadow-[0_4px_16px_rgba(32,112,160,0.06)] hover:shadow-[0_8px_26px_rgba(32,112,160,0.14)] hover:border-[#2070A0] transition-all cursor-pointer flex flex-col justify-between active:scale-[0.99] select-none"
                >
                  <div className="space-y-3">
                    {/* Cabeçalho do Card */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="h-12 w-12 rounded-2xl bg-[#E5EFF6] text-[#2070A0] flex items-center justify-center font-serif italic font-black text-xl border border-[#C2D7E8] shrink-0">
                          {collab.name.charAt(0)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3
                            className="font-black text-base sm:text-lg text-[#1B2A38] uppercase break-words leading-tight"
                            title={collab.name}
                          >
                            {collab.name}
                          </h3>
                          <span className="text-[11px] font-bold text-[#5A6D80] uppercase block truncate">
                            {collab.role || collab.department || 'PRODUÇÃO'}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-lg shrink-0 ${
                          collab.unidade === 'MATRIZ'
                            ? 'bg-[#2070A0] text-white'
                            : 'bg-[#B45309] text-white'
                        }`}
                      >
                        {collab.unidade}
                      </span>
                    </div>

                    {/* Resumo dos Horários Batidos Hoje */}
                    <div className="p-2.5 rounded-2xl bg-[#F2F7FA] border border-[#E5EFF6] space-y-1.5">
                      <div className="text-[10px] font-bold text-[#5A6D80] uppercase flex items-center justify-between">
                        <span>REGISTROS DE HOJE:</span>
                        <span className="font-mono text-[#2070A0]">
                          {collab.allowed_start && collab.allowed_end
                            ? `${collab.allowed_start} ÀS ${collab.allowed_end}`
                            : 'HORÁRIO GERAL'}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 text-center">
                        <div className="p-1 rounded-xl bg-white border border-[#D6E3EE]">
                          <span className="text-[9px] font-bold text-gray-400 block uppercase">
                            ENTR
                          </span>
                          <span className="font-mono text-xs font-bold text-[#1B2A38]">
                            {today?.entry_1 || '—'}
                          </span>
                        </div>
                        <div className="p-1 rounded-xl bg-white border border-[#D6E3EE]">
                          <span className="text-[9px] font-bold text-gray-400 block uppercase">
                            ALM
                          </span>
                          <span className="font-mono text-xs font-bold text-[#1B2A38]">
                            {today?.exit_1 || '—'}
                          </span>
                        </div>
                        <div className="p-1 rounded-xl bg-white border border-[#D6E3EE]">
                          <span className="text-[9px] font-bold text-gray-400 block uppercase">
                            VOLT
                          </span>
                          <span className="font-mono text-xs font-bold text-[#1B2A38]">
                            {today?.entry_2 || '—'}
                          </span>
                        </div>
                        <div className="p-1 rounded-xl bg-white border border-[#D6E3EE]">
                          <span className="text-[9px] font-bold text-gray-400 block uppercase">
                            SAÍD
                          </span>
                          <span className="font-mono text-xs font-bold text-[#1B2A38]">
                            {today?.exit_2 || '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Próxima Ação */}
                  <div className="mt-4 pt-3 border-t border-[#E5EFF6] flex items-center justify-between">
                    <span
                      className={`px-3 py-1 rounded-xl text-[11px] font-black uppercase tracking-wide flex items-center gap-1.5 ${nextActionColor}`}
                    >
                      {hasS2 ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : !hasE1 ? (
                        <LogIn className="h-3.5 w-3.5" />
                      ) : !hasS1 ? (
                        <Coffee className="h-3.5 w-3.5" />
                      ) : !hasE2 ? (
                        <LogIn className="h-3.5 w-3.5" />
                      ) : (
                        <LogOut className="h-3.5 w-3.5" />
                      )}
                      <span>{nextActionLabel}</span>
                    </span>

                    <span className="text-xs font-black text-[#2070A0] uppercase flex items-center gap-0.5">
                      <span>TOCAR</span>
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {/* ========================================================================= */}
      {/* RODAPÉ: LINKS E INFORMAÇÕES DE QUIOSQUE                                   */}
      {/* ========================================================================= */}
      <footer className="bg-white border-t border-[#D6E3EE] py-3.5 px-4 sm:px-8 text-xs text-[#5A6D80]">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#1B2A38] uppercase">SISTEMA MRT BUSMAR:</span>
            <span className="uppercase">
              ESTE TERMINAL OPERA EM MODO QUIOSQUE E NUNCA BLOQUEIA POR INATIVIDADE.
            </span>
          </div>

          {/* [0.0.832] Botão destacado (azul institucional #2070A0) "ACESSAR SISTEMA" */}
          <div className="flex items-center gap-3">
            <Link
              to="/painel"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#2070A0] border border-white text-white text-xs font-bold uppercase shadow-md hover:bg-[#1B5E86] transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>ACESSAR SISTEMA</span>
            </Link>
          </div>
        </div>
      </footer>

      {/* ========================================================================= */}
      {/* MODAL: TECLADO NUMÉRICO DE DIGITAÇÃO DE PIN DO COLABORADOR                */}
      {/* ========================================================================= */}
      <Dialog
        open={Boolean(selectedCollab)}
        onOpenChange={(open) => !open && setSelectedCollab(null)}
      >
        <DialogContent className="rounded-3xl border-2 border-[#2070A0] w-[95vw] sm:max-w-md p-5 sm:p-6 bg-white shadow-2xl">
          <DialogHeader className="text-center pb-2 border-b border-[#E5EFF6]">
            <DialogTitle className="font-serif italic text-xl sm:text-2xl text-[#1B2A38] uppercase font-black">
              MARCAÇÃO DE PONTO
            </DialogTitle>
            <DialogDescription className="text-xs uppercase font-bold text-[#2070A0]">
              {selectedCollab?.name} • UNIDADE: {selectedCollab?.unidade}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Display do PIN */}
            <div className="text-center space-y-1.5">
              <span className="text-[11px] font-bold text-[#5A6D80] uppercase">
                DIGITE SEU PIN PESSOAL (4 A 6 DÍGITOS):
              </span>
              <div className="h-14 rounded-2xl bg-[#F2F7FA] border-2 border-[#C2D7E8] flex items-center justify-center gap-2 px-4 shadow-inner">
                {Array.from({ length: Math.max(4, pinDigits.length) }).map((_, idx) => {
                  const hasDigit = idx < pinDigits.length
                  return (
                    <div
                      key={idx}
                      className={`h-4 w-4 rounded-full transition-all ${
                        hasDigit ? 'bg-[#2070A0] scale-110' : 'bg-gray-300'
                      }`}
                    />
                  )
                })}
              </div>
            </div>

            {/* Teclado Numérico Virtual Amigável para Toque */}
            <div className="grid grid-cols-3 gap-2.5 max-w-[300px] mx-auto select-none">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleKeyPress(digit)}
                  className="h-14 rounded-2xl bg-[#E5EFF6] hover:bg-[#D6E3EE] active:bg-[#C2D7E8] text-[#1B2A38] font-mono text-2xl font-black shadow-xs transition-all flex items-center justify-center border border-[#C2D7E8]"
                >
                  {digit}
                </button>
              ))}

              <button
                type="button"
                onClick={handleClearDigits}
                className="h-14 rounded-2xl bg-gray-100 hover:bg-gray-200 active:bg-gray-300 text-gray-700 font-bold text-xs uppercase shadow-xs transition-all flex items-center justify-center border border-gray-300"
                title="LIMPAR"
              >
                LIMPAR
              </button>

              <button
                type="button"
                onClick={() => handleKeyPress('0')}
                className="h-14 rounded-2xl bg-[#E5EFF6] hover:bg-[#D6E3EE] active:bg-[#C2D7E8] text-[#1B2A38] font-mono text-2xl font-black shadow-xs transition-all flex items-center justify-center border border-[#C2D7E8]"
              >
                0
              </button>

              <button
                type="button"
                onClick={handleDeleteDigit}
                className="h-14 rounded-2xl bg-amber-50 hover:bg-amber-100 active:bg-amber-200 text-amber-800 font-bold text-sm uppercase shadow-xs transition-all flex items-center justify-center border border-amber-300"
                title="APAGAR DÍGITO"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            {/* Botões de Ação */}
            <div className="pt-2 flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedCollab(null)}
                className="h-12 flex-1 rounded-2xl border-gray-300 text-xs font-bold uppercase text-gray-700"
              >
                CANCELAR
              </Button>

              <Button
                type="button"
                disabled={submittingPin || pinDigits.length < 4}
                onClick={handleConfirmPin}
                className="h-12 flex-1 rounded-2xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-black uppercase shadow-md flex items-center justify-center gap-2"
              >
                {submittingPin ? (
                  <span>CONFIRMANDO...</span>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>CONFIRMAR PONTO</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default PontoKiosk
