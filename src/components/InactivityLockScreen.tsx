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
      className="fixed inset-0 z-[100000] flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#1A2218] via-[#121811] to-[#0A0E0A] text-white overflow-y-auto select-none backdrop-blur-md"
    >
      {/* Luz ambiente de fundo verde esmeralda institucional */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 bg-[#5B8C51]/15 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-[#1B231A]/95 border-2 border-[#5B8C51]/40 rounded-3xl p-6 sm:p-8 shadow-[0_25px_70px_rgba(0,0,0,0.8)] relative z-10 my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Identidade Visual da Empresa */}
        <div className="flex flex-col items-center text-center pb-5 border-b border-[#2C382A]">
          {(() => {
            const logoUrl = getCompanyLogoUrl(companyProfile)
            if (logoUrl && !logoFailed) {
              return (
                <div className="h-12 max-w-[160px] rounded-2xl overflow-hidden bg-white/95 p-1.5 flex items-center justify-center shadow-md mb-2.5">
                  <img
                    src={logoUrl}
                    alt={companyProfile?.legal_name || 'MRT BUSMAR'}
                    onError={() => setLogoFailed(true)}
                    className="max-h-9 max-w-full object-contain"
                  />
                </div>
              )
            }
            return (
              <div className="h-12 w-12 rounded-2xl bg-[#5B8C51] text-white flex items-center justify-center shadow-md mb-2.5 border border-[#8FB887]/40">
                <span className="font-serif italic font-bold text-xl tracking-tight">MB</span>
              </div>
            )
          })()}

          <h1 className="font-serif italic font-bold text-lg sm:text-xl text-white tracking-tight uppercase">
            {companyProfile?.legal_name?.trim() ||
              companyProfile?.trade_name?.trim() ||
              'MRT BUSMAR'}
          </h1>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8FC982] mt-0.5">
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
                className="h-20 w-20 rounded-full object-cover border-3 border-[#5B8C51] shadow-lg ring-4 ring-[#5B8C51]/20"
              />
            ) : (
              <div className="h-20 w-20 rounded-full bg-[#5B8C51]/30 text-[#A2E297] flex items-center justify-center font-serif italic font-black text-3xl border-2 border-[#8FB887]/60 shadow-lg ring-4 ring-[#5B8C51]/20">
                {userInitial}
              </div>
            )}
            <div
              className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-amber-500 text-neutral-950 flex items-center justify-center shadow-md border-2 border-[#1B231A]"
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
              <p className="text-xs text-[#9EAD9A] font-mono lowercase truncate max-w-xs mx-auto">
                {user.email}
              </p>
            )}
          </div>
        </div>

        {/* Mensagem explicativa */}
        <p className="text-[11px] text-center text-[#B5C4B2] uppercase leading-relaxed mb-4 px-1">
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
                <KeyRound className="h-3.5 w-3.5 text-[#8FC982]" />
                SENHA DO USUÁRIO
              </span>
              <span className="text-[10px] text-[#8FC982] font-semibold lowercase">
                autenticação segura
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
                className="h-11 rounded-xl bg-[#131912] border-[#384835] text-white pr-10 text-xs placeholder:text-neutral-500 placeholder:uppercase focus-visible:ring-[#5B8C51] focus-visible:border-[#5B8C51]"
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
            className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#4D7644] text-white font-bold text-xs uppercase tracking-wider transition-all shadow-[0_4px_16px_rgba(91,140,81,0.35)] flex items-center justify-center gap-2 cursor-pointer"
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
        <div className="mt-5 pt-4 border-t border-[#2C382A] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-[#8A9A86]">
          <div className="flex items-center gap-1.5 text-[11px] uppercase">
            <ShieldCheck className="h-3.5 w-3.5 text-[#8FC982]" />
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
