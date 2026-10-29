import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/use-auth'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import { UserX, LogOut, ShieldAlert, Clock, User, Building2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface CollaboratorBlockedScreenProps {
  reason?: string
  blockedAt?: string
  blockedByName?: string
}

export function CollaboratorBlockedScreen({
  reason,
  blockedAt,
  blockedByName,
}: CollaboratorBlockedScreenProps) {
  const { user, signOut } = useAuth()
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [logoFailed, setLogoFailed] = useState(false)

  useEffect(() => {
    getCompanyProfile()
      .then((cp) => setCompanyProfile(cp))
      .catch(() => null)
  }, [])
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

  return (
    <div className="fixed inset-0 z-[99999] flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#1C1F1B] via-[#121612] to-[#0A0D0A] text-white overflow-y-auto">
      <div className="w-full max-w-lg bg-[#1B221A] border-2 border-[#C76A5A] rounded-3xl p-6 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.6)] relative z-10 my-auto">
        {/* Identidade Visual */}
        <div className="flex flex-col items-center text-center pb-6 border-b border-[#2C3629]">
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

        {/* Mensagem de Bloqueio Individual */}
        <div className="my-6 p-5 rounded-2xl bg-red-950/50 border border-red-500/50 text-left space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-red-500/20 border border-red-500/40 text-red-400 flex items-center justify-center shrink-0">
              <UserX className="h-6 w-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-300 text-[10px] font-bold uppercase tracking-wider border border-red-500/30">
                <ShieldAlert className="h-3 w-3" />
                Acesso Individual Suspenso
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white mt-1">
                Acesso bloqueado pelo administrador
              </h2>
            </div>
          </div>

          <p className="text-xs text-neutral-300 leading-relaxed">
            Seu usuário{' '}
            <strong className="text-white">
              {user?.name || user?.email || 'deste colaborador'}
            </strong>{' '}
            foi bloqueado individualmente pela administração da empresa. Suas sessões ativas foram
            interrompidas e não é possível operar o sistema no momento.
          </p>

          <div className="pt-2 border-t border-red-500/20 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-neutral-300">
            {blockedAt && (
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-red-400 shrink-0" />
                <span>
                  Bloqueado em: <strong>{formatDate(blockedAt)}</strong>
                </span>
              </div>
            )}
            {blockedByName && (
              <div className="flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-red-400 shrink-0" />
                <span>
                  Administrador: <strong>{blockedByName}</strong>
                </span>
              </div>
            )}
          </div>

          {reason && (
            <div className="text-[11px] text-neutral-200 italic bg-black/40 p-3 rounded-xl border border-red-500/20">
              <strong>Motivo:</strong> "{reason}"
            </div>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-[#131D28] border border-[#1E2E40] text-xs text-neutral-300 space-y-2">
          <p className="font-semibold text-white">O que fazer agora?</p>
          <p className="text-[11px] text-neutral-400 leading-relaxed">
            Caso considere que este bloqueio ocorreu por engano ou se precisar regularizar seu
            acesso, entre em contato diretamente com o administrador ou com a gerência da MRT
            Busmar.
          </p>
        </div>

        <div className="mt-6 pt-4 border-t border-[#1E2E40] flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-neutral-400">
            <Building2 className="h-3.5 w-3.5 text-[#6DB8E8]" />
            <span>MRT Busmar Indústria</span>
          </div>

          <Button
            type="button"
            onClick={() => {
              signOut()
              window.location.href = '/login'
            }}
            variant="destructive"
            className="rounded-xl h-10 px-4 bg-[#C76A5A] hover:bg-[#A84F40] text-white font-semibold text-xs flex items-center gap-2"
          >
            <LogOut className="h-4 w-4" />
            <span>Sair para tela de Login</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
