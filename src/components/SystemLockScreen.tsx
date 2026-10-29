import { useState, useEffect } from 'react'
import { useSystemLock } from '@/hooks/use-system-lock'
import { useAuth } from '@/hooks/use-auth'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import {
  Lock,
  ShieldAlert,
  Unlock,
  KeyRound,
  AlertTriangle,
  Clock,
  User,
  Eye,
  EyeOff,
  LogOut,
  Building2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'

export function SystemLockScreen() {
  const { lockData, unlock } = useSystemLock()
  const { user, signOut } = useAuth()
  const { toast } = useToast()

  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [logoFailed, setLogoFailed] = useState(false)
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    getCompanyProfile()
      .then(setCompanyProfile)
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (user?.email) {
      setAdminEmail(user.email)
    }
  }, [user?.email])

  const formatDate = (isoString?: string) => {
    if (!isoString) return ''
    try {
      const d = new Date(isoString)
      return d.toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'medium',
      })
    } catch {
      return isoString
    }
  }

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage('')

    const cleanEmail = adminEmail.trim().toLowerCase()
    if (!cleanEmail) {
      setErrorMessage('Informe o e-mail do administrador para desbloqueio.')
      return
    }

    if (!adminPassword) {
      setErrorMessage('Digite sua senha de administrador.')
      return
    }

    setUnlocking(true)
    try {
      const res = await unlock(
        cleanEmail,
        adminPassword,
        'Desbloqueio efetuado pela tela de emergência',
      )
      if (!res.success) {
        setErrorMessage(res.error || 'Credenciais inválidas ou sem permissão de administrador.')
        toast({
          title: 'Não foi possível desbloquear',
          description: res.error || 'Verifique as credenciais de administrador.',
          variant: 'destructive',
        })
      } else {
        toast({
          title: 'Sistema desbloqueado com sucesso!',
          description: 'Acesso normal restabelecido para todos os colaboradores.',
        })
        setAdminPassword('')
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao processar o desbloqueio.')
    } finally {
      setUnlocking(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#0F1722] via-[#121B26] to-[#0A1017] text-white overflow-y-auto">
      {/* Luz ambiente de alerta âmbar/vermelho sutil no topo */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 bg-red-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-lg bg-[#141E2B] border-2 border-[#C76A5A]/50 rounded-3xl p-6 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.6)] relative z-10 my-auto">
        {/* Identidade Visual da Empresa */}
        <div className="flex flex-col items-center text-center pb-6 border-b border-[#203144]">
          {(() => {
            const logoUrl = getCompanyLogoUrl(companyProfile)
            if (logoUrl && !logoFailed) {
              return (
                <div className="h-14 max-w-[180px] rounded-2xl overflow-hidden bg-white/95 p-1.5 flex items-center justify-center shadow-md mb-3">
                  <img
                    src={logoUrl}
                    alt={companyProfile?.legal_name || 'Logo'}
                    onError={() => setLogoFailed(true)}
                    className="max-h-11 max-w-full object-contain"
                  />
                </div>
              )
            }
            return (
              <div className="h-14 w-14 rounded-2xl bg-[#2070A0] text-white flex items-center justify-center shadow-md mb-3 border border-[#2070A0]/40">
                <span className="font-serif italic font-bold text-2xl tracking-tight">MB</span>
              </div>
            )
          })()}

          <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-white tracking-tight">
            {companyProfile?.legal_name?.trim() ||
              companyProfile?.trade_name?.trim() ||
              'MRT Busmar'}
          </h1>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6DB8E8] mt-0.5">
            Corte & Dobra de Chapas Metálicas
          </p>
        </div>

        {/* Status de Bloqueio em Destaque */}
        <div className="my-6 p-4 rounded-2xl bg-red-950/40 border border-red-500/40 text-left space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-red-500/20 border border-red-500/40 text-red-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-300 text-[10px] font-bold uppercase tracking-wider border border-red-500/30">
                <Lock className="h-3 w-3" />
                Bloqueio Total do Sistema
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white mt-1">
                Sistema Temporariamente Bloqueado
              </h2>
            </div>
          </div>

          <p className="text-xs text-neutral-300 leading-relaxed">
            O acesso a todos os módulos, consultas e operações do sistema foi temporariamente
            suspenso por um administrador por motivos de segurança ou manutenção.
          </p>

          <div className="pt-2 border-t border-red-500/20 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-neutral-300">
            {lockData?.locked_at && (
              <div className="flex items-center gap-1.5 text-neutral-300">
                <Clock className="h-3.5 w-3.5 text-red-400 shrink-0" />
                <span>
                  Bloqueado em: <strong>{formatDate(lockData.locked_at)}</strong>
                </span>
              </div>
            )}
            {lockData?.locked_by_name && (
              <div className="flex items-center gap-1.5 text-neutral-300">
                <User className="h-3.5 w-3.5 text-red-400 shrink-0" />
                <span>
                  Por: <strong>{lockData.locked_by_name}</strong>
                </span>
              </div>
            )}
          </div>

          {lockData?.reason && (
            <p className="text-[11px] text-neutral-300 italic bg-black/25 p-2 rounded-xl">
              Motivo informado: "{lockData.reason}"
            </p>
          )}
        </div>

        {/* Formulário de Desbloqueio Exclusivo para Administrador */}
        <div className="bg-[#182332] border border-[#23354B] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#23354B]">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#6DB8E8]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#6DB8E8]">
                Destravar Acesso (Administrador)
              </span>
            </div>
            <span className="text-[10px] text-neutral-400">Validação segura</span>
          </div>

          <p className="text-xs text-neutral-300 leading-relaxed">
            Apenas administradores autenticados podem liberar o sistema. Digite suas credenciais
            para destravar:
          </p>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/50 text-xs text-red-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleUnlock} className="space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="lockAdminEmail" className="text-xs font-semibold text-neutral-200">
                E-mail de Administrador
              </Label>
              <Input
                id="lockAdminEmail"
                type="email"
                placeholder="marcostraca@icloud.com"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="h-10 rounded-xl bg-[#0F1722] border-[#25384E] text-white text-xs placeholder:text-neutral-500 focus-visible:ring-[#2070A0]"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="lockAdminPassword" className="text-xs font-semibold text-neutral-200">
                Senha de Administrador
              </Label>
              <div className="relative">
                <Input
                  id="lockAdminPassword"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="h-10 rounded-xl bg-[#0F1722] border-[#25384E] text-white pr-10 text-xs placeholder:text-neutral-500 focus-visible:ring-[#2070A0]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={unlocking}
              className="w-full h-11 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white font-semibold text-xs transition-all shadow-[0_4px_16px_rgba(32,112,160,0.3)] flex items-center justify-center gap-2"
            >
              {unlocking ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Validando credenciais...</span>
                </>
              ) : (
                <>
                  <Unlock className="h-4 w-4" />
                  <span>Desbloquear Sistema</span>
                </>
              )}
            </Button>
          </form>
        </div>

        {/* Rodapé da tela de bloqueio com botão de Logout se o usuário estiver com sessão aberta */}
        <div className="mt-6 pt-4 border-t border-[#203144] flex items-center justify-between text-xs text-neutral-400">
          <div className="flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-[#6DB8E8]" />
            <span>MRT Busmar Indústria & Comércio</span>
          </div>

          {user && (
            <button
              type="button"
              onClick={() => {
                signOut()
                toast({
                  title: 'Desconectado',
                  description: 'Sua sessão foi encerrada com segurança.',
                })
              }}
              className="inline-flex items-center gap-1 text-red-400 hover:text-red-300 hover:underline text-xs font-semibold"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sair da minha conta</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
