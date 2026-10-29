import { useState, useEffect } from 'react'
import { useAuth, formatDisplayName } from '@/hooks/use-auth'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import {
  Lock,
  Unlock,
  KeyRound,
  AlertTriangle,
  Eye,
  EyeOff,
  LogOut,
  Building2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import pb from '@/lib/pocketbase/client'

/**
 * Tela de Bloqueio por Inatividade:
 * - Overlay em tela cheia por cima de todo o sistema (inclusive sidebar e header), z-index máximo;
 * - Mostra nome e foto/avatar do usuário logado em CAIXA ALTA;
 * - Campo de senha com botão de mostrar/ocultar;
 * - Validação REAL contra o PocketBase via authWithPassword com o e-mail do usuário logado;
 * - Senha incorreta: mensagem de erro em CAIXA ALTA, permanece bloqueado;
 * - Senha correta: destrava a tela, sistema volta na mesma rota e mesmos dados, reinicia timer de inatividade;
 * - Opção de "SAIR"/deslogar de verdade caso não seja a mesma pessoa no computador;
 * - Todos os textos estritamente em CAIXA ALTA (regra permanente).
 */
export function InactivityLockScreen() {
  const { user, unlockScreen, signOut } = useAuth()
  const { toast } = useToast()

  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [logoFailed, setLogoFailed] = useState(false)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    getCompanyProfile()
      .then(setCompanyProfile)
      .catch(() => {})
  }, [])

  if (!user) return null

  const displayName = (
    formatDisplayName(user) ||
    user.name ||
    user.email ||
    'USUÁRIO'
  ).toUpperCase()
  const userInitial = displayName.charAt(0).toUpperCase() || 'U'

  // URL do avatar do usuário se houver arquivo na collection users
  const userAvatarUrl =
    user.avatar && typeof user.avatar === 'string' ? pb.files.getURL(user, user.avatar) : null

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage('')

    if (!password.trim()) {
      setErrorMessage('DIGITE SUA SENHA PARA DESBLOQUEAR A TELA.')
      return
    }

    setUnlocking(true)
    try {
      const res = await unlockScreen(password)
      if (!res.success) {
        const err = (res.error || 'SENHA INCORRETA. TENTE NOVAMENTE.').toUpperCase()
        setErrorMessage(err)
        toast({
          title: 'NÃO FOI POSSÍVEL DESBLOQUEAR',
          description: err,
          variant: 'destructive',
        })
      } else {
        toast({
          title: 'TELA DESBLOQUEADA',
          description: 'BEM-VINDO DE VOLTA! SUA SESSÃO FOI RESTABELECIDA.',
        })
        setPassword('')
      }
    } catch (err: any) {
      const msg = (err?.message || 'FALHA AO PROCESSAR O DESBLOQUEIO.').toUpperCase()
      setErrorMessage(msg)
    } finally {
      setUnlocking(false)
    }
  }

  const handleSignOutNow = () => {
    signOut()
    toast({
      title: 'SESSÃO ENCERRADA',
      description: 'VOCÊ SAIU DO SISTEMA COM SEGURANÇA.',
    })
    window.location.href = '/login?reason=user_logout'
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="TELA DE BLOQUEIO POR INATIVIDADE"
      className="fixed inset-0 z-[100000] flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#0B1824] via-[#0E1F2E] to-[#060D14] text-white overflow-y-auto select-none backdrop-blur-md"
    >
      {/* Luz ambiente de fundo azul institucional harmonizado (#2070A0) */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 bg-[#2070A0]/20 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-[#112233]/95 border-2 border-[#2070A0]/45 rounded-3xl p-6 sm:p-8 shadow-[0_25px_70px_rgba(0,0,0,0.85)] relative z-10 my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Identidade Visual da Empresa: Logo de MINHA EMPRESA no topo do cartão */}
        <div className="flex flex-col items-center text-center pb-5 border-b border-[#1E364C]">
          {(() => {
            const logoUrl = getCompanyLogoUrl(companyProfile)
            if (logoUrl && !logoFailed) {
              return (
                <div className="w-full max-w-[280px] h-[120px] max-h-[140px] rounded-2xl bg-white/95 p-3 flex items-center justify-center shadow-lg mb-3 border border-[#2070A0]/30 transition-all">
                  <img
                    src={logoUrl}
                    alt={companyProfile?.legal_name || 'LOGO MRT BUSMAR'}
                    onError={() => setLogoFailed(true)}
                    className="max-h-[110px] w-auto max-w-full object-contain drop-shadow-xs"
                  />
                </div>
              )
            }
            return (
              <div className="flex flex-col items-center justify-center mb-3">
                <div className="h-16 w-16 rounded-2xl bg-[#2070A0] text-white flex items-center justify-center shadow-lg border-2 border-[#4A9FD1]/40 mb-2">
                  <span className="font-serif italic font-bold text-2xl tracking-tight">MB</span>
                </div>
                <span className="font-serif italic font-bold text-xl sm:text-2xl text-white tracking-wider uppercase">
                  MRT BUSMAR
                </span>
              </div>
            )
          })()}

          <h1 className="font-serif italic font-bold text-base sm:text-lg text-white tracking-tight uppercase">
            {companyProfile?.legal_name?.trim() ||
              companyProfile?.trade_name?.trim() ||
              'MRT BUSMAR'}
          </h1>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6DB8E8] mt-0.5">
            SISTEMA DE GESTÃO INTEGRADA · CORTE & DOBRA
          </p>
        </div>

        {/* Card do Usuário Logado & Status de Tela Bloqueada */}
        <div className="my-5 flex flex-col items-center text-center space-y-3">
          {/* Avatar / Foto com ícone de cadeado */}
          <div className="relative">
            {userAvatarUrl ? (
              <img
                src={userAvatarUrl}
                alt={displayName}
                className="h-20 w-20 rounded-full object-cover border-3 border-[#2070A0] shadow-lg ring-4 ring-[#2070A0]/25"
              />
            ) : (
              <div className="h-20 w-20 rounded-full bg-[#2070A0]/30 text-[#8EC5E8] flex items-center justify-center font-serif italic font-black text-3xl border-2 border-[#4A9FD1]/60 shadow-lg ring-4 ring-[#2070A0]/25">
                {userInitial}
              </div>
            )}
            <div
              className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-amber-500 text-neutral-950 flex items-center justify-center shadow-md border-2 border-[#112233]"
              title="TELA BLOQUEADA"
            >
              <Lock className="h-3.5 w-3.5 stroke-[2.5]" />
            </div>
          </div>

          <div className="space-y-1 w-full px-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10.5px] font-bold uppercase tracking-wider">
              <Lock className="h-3 w-3" />
              <span>TELA BLOQUEADA POR INATIVIDADE</span>
            </div>

            <h2
              className="text-base sm:text-lg font-bold text-white uppercase break-words leading-tight pt-1"
              title={displayName}
            >
              {displayName}
            </h2>

            {user.email && (
              <p className="text-xs text-[#8BA4BA] font-mono lowercase truncate max-w-xs mx-auto">
                {user.email}
              </p>
            )}
          </div>
        </div>

        {/* Mensagem explicativa */}
        <p className="text-[11px] text-center text-[#A2B9CD] uppercase leading-relaxed mb-4 px-1">
          SUA SESSÃO CONTINUA PRESERVADA. DIGITE SUA SENHA PESSOAL PARA DESBLOQUEAR A TELA E
          CONTINUAR DE ONDE PAROU.
        </p>

        {/* Banner de erro quando a senha estiver errada */}
        {errorMessage && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-2xl bg-red-950/70 border border-red-500/60 text-xs text-red-200 flex items-start gap-2 shadow-inner"
          >
            <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5 animate-bounce" />
            <span className="font-bold uppercase tracking-wide leading-tight">{errorMessage}</span>
          </div>
        )}

        {/* Formulário de Desbloqueio com Senha do Próprio Usuário */}
        <form onSubmit={handleUnlock} className="space-y-3.5">
          <div className="space-y-1 text-left">
            <Label
              htmlFor="inactivityPassword"
              className="text-xs font-bold text-neutral-200 uppercase tracking-wide flex items-center justify-between"
            >
              <span className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-[#6DB8E8]" />
                SENHA DO USUÁRIO
              </span>
              <span className="text-[10px] text-[#6DB8E8] font-bold uppercase">
                AUTENTICAÇÃO SEGURA
              </span>
            </Label>
            <div className="relative">
              <Input
                id="inactivityPassword"
                type={showPassword ? 'text' : 'password'}
                placeholder="DIGITE SUA SENHA"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 rounded-xl bg-[#0D1824] border-[#1E364C] text-white pr-10 text-xs placeholder:text-neutral-500 placeholder:uppercase focus-visible:ring-[#2070A0] focus-visible:border-[#2070A0]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white transition-colors cursor-pointer"
                title={showPassword ? 'OCULTAR SENHA' : 'MOSTRAR SENHA'}
                aria-label={showPassword ? 'OCULTAR SENHA' : 'MOSTRAR SENHA'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            disabled={unlocking}
            className="w-full h-11 rounded-xl bg-[#2070A0] hover:bg-[#1A5C84] text-white font-bold text-xs uppercase tracking-wider transition-all shadow-[0_4px_16px_rgba(32,112,160,0.4)] flex items-center justify-center gap-2 cursor-pointer"
          >
            {unlocking ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                <span>VALIDANDO SENHA...</span>
              </>
            ) : (
              <>
                <Unlock className="h-4 w-4" />
                <span>DESBLOQUEAR TELA</span>
              </>
            )}
          </Button>
        </form>

        {/* Rodapé: Opção de SAIR / ENCERRAR para outro usuário */}
        <div className="mt-5 pt-4 border-t border-[#1E364C] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-[#8BA4BA]">
          <div className="flex items-center gap-1.5 text-[11px] uppercase">
            <ShieldCheck className="h-3.5 w-3.5 text-[#6DB8E8]" />
            <span>PROTEÇÃO DE TELA ATIVA</span>
          </div>

          <button
            type="button"
            onClick={handleSignOutNow}
            className="inline-flex items-center gap-1.5 text-red-400 hover:text-red-300 font-bold uppercase text-xs transition-colors cursor-pointer px-2 py-1 rounded-lg hover:bg-red-950/40"
            title="SAIR DO SISTEMA E TROCAR DE USUÁRIO"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>NÃO É VOCÊ? SAIR / ENCERRAR</span>
          </button>
        </div>
      </div>
    </div>
  )
}
