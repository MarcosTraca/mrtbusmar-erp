import { useState } from 'react'
import { useSystemLock } from '@/hooks/use-system-lock'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import {
  Lock,
  Unlock,
  ShieldAlert,
  AlertTriangle,
  History,
  KeyRound,
  Eye,
  EyeOff,
  Clock,
  User,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'

interface SystemLockButtonProps {
  className?: string
  variant?: 'default' | 'compact'
}

export function SystemLockButton({ className = '', variant = 'default' }: SystemLockButtonProps) {
  const { isLocked, lockData, history, lock, unlock } = useSystemLock()
  const { user } = useAuth()
  const { toast } = useToast()

  const isAdmin = isUserAdmin(user)
  const [modalOpen, setModalOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [adminPassword, setAdminPassword] = useState('')
  const [adminEmail, setAdminEmail] = useState(user?.email || 'marcostraca@icloud.com')
  const [showPassword, setShowPassword] = useState(false)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  if (!isAdmin) {
    return null
  }

  const handleOpenModal = () => {
    setAdminPassword('')
    setAdminEmail(user?.email || 'marcostraca@icloud.com')
    setShowPassword(false)
    setReason('')
    setFormError('')
    setModalOpen(true)
  }

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')

    if (!adminPassword) {
      setFormError('Digite sua senha de administrador para confirmar a operação.')
      return
    }

    setSubmitting(true)
    try {
      if (isLocked) {
        // Desbloqueio
        const res = await unlock(adminEmail, adminPassword, reason)
        if (!res.success) {
          setFormError(res.error || 'Credenciais de administrador inválidas.')
          toast({
            title: 'Erro ao desbloquear',
            description: res.error || 'Verifique sua senha.',
            variant: 'destructive',
          })
        } else {
          toast({
            title: 'Sistema Desbloqueado!',
            description: 'O acesso normal foi liberado para todos os colaboradores.',
          })
          setModalOpen(false)
        }
      } else {
        // Bloqueio Total
        const res = await lock(adminPassword, reason)
        if (!res.success) {
          setFormError(res.error || 'Credenciais de administrador inválidas.')
          toast({
            title: 'Erro ao bloquear sistema',
            description: res.error || 'Verifique sua senha.',
            variant: 'destructive',
          })
        } else {
          toast({
            title: 'Bloqueio Total Ativado!',
            description:
              'Todos os colaboradores sem credencial de admin foram expulsos para a tela de bloqueio.',
            variant: 'destructive',
          })
          setModalOpen(false)
        }
      }
    } catch (err: any) {
      setFormError(err?.message || 'Falha ao processar solicitação.')
    } finally {
      setSubmitting(false)
    }
  }

  const formatDate = (isoString?: string) => {
    if (!isoString) return ''
    try {
      return new Date(isoString).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'medium',
      })
    } catch {
      return isoString
    }
  }

  return (
    <>
      <div className={`inline-flex items-center gap-2 ${className}`}>
        <Button
          type="button"
          onClick={handleOpenModal}
          className={`h-11 px-4 rounded-2xl font-semibold text-xs transition-all flex items-center gap-2 shrink-0 ${
            isLocked
              ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-[0_4px_16px_rgba(217,119,6,0.35)] animate-pulse'
              : 'bg-red-600 hover:bg-red-700 text-white shadow-[0_4px_16px_rgba(220,38,38,0.25)]'
          }`}
          title={
            isLocked
              ? 'Sistema bloqueado. Clique para destravar o sistema com sua senha de administrador.'
              : 'Bloqueio de Emergência: restringe o acesso de todos os colaboradores.'
          }
        >
          {isLocked ? (
            <>
              <Unlock className="h-4 w-4 shrink-0" />
              <span>
                {variant === 'compact' ? 'Destravar Sistema' : 'Destravar / Liberar Sistema'}
              </span>
            </>
          ) : (
            <>
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                {variant === 'compact' ? 'Bloquear Sistema' : 'Bloqueio Total do Sistema'}
              </span>
            </>
          )}
        </Button>

        {/* Botão de Histórico / Auditoria */}
        <Button
          type="button"
          variant="outline"
          onClick={() => setHistoryOpen(true)}
          className="h-11 px-3 rounded-2xl border-[#DCE8D6] hover:bg-[#EDF4E9] text-[#22301E] text-xs font-semibold flex items-center gap-1.5 shrink-0"
          title="Ver histórico de auditoria de bloqueios e desbloqueios"
        >
          <History className="h-4 w-4 text-[#5B8C51]" />
          <span className="hidden sm:inline">Auditoria</span>
        </Button>
      </div>

      {/* Modal de Confirmação Exigindo Senha do Administrador */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <form onSubmit={handleConfirmAction}>
            <DialogHeader>
              <div
                className={`h-12 w-12 rounded-2xl flex items-center justify-center mb-2 border ${
                  isLocked
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-red-50 text-red-600 border-red-200'
                }`}
              >
                {isLocked ? <Unlock className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6" />}
              </div>
              <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                {isLocked ? 'Desbloquear o Sistema' : 'Bloqueio Total de Emergência'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                {isLocked
                  ? 'Você está prestes a restaurar o acesso de todos os colaboradores ao MRT Busmar.'
                  : 'Atenção: TODOS os usuários logados serão expulsos do sistema para uma tela de bloqueio e novos logins serão impedidos até que você destrave com sua senha.'}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 text-xs">
              {/* Alerta explicativo */}
              <div
                className={`p-3.5 rounded-2xl border flex items-start gap-2.5 ${
                  isLocked
                    ? 'bg-amber-50/70 border-amber-300 text-amber-900'
                    : 'bg-red-50/80 border-red-300 text-red-900'
                }`}
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold text-[11px]">
                    {isLocked ? 'Restauração Imediata em Realtime' : 'Ação de Alta Sensibilidade'}
                  </p>
                  <p className="text-[11px] leading-relaxed">
                    {isLocked
                      ? 'Ao confirmar, o status será atualizado imediatamente em tempo real via PocketBase, liberando painel, ordens e consultas.'
                      : 'Não basta um clique: para confirmar o bloqueio de emergência, você deve digitar sua própria senha de administrador abaixo.'}
                  </p>
                </div>
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-red-100 border border-red-300 text-red-800 text-xs font-medium">
                  {formError}
                </div>
              )}

              {/* Informação do Administrador Logado */}
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E]">
                  Administrador Responsável
                </Label>
                <Input
                  type="email"
                  disabled
                  value={user?.email || adminEmail}
                  className="h-10 rounded-xl bg-neutral-100 border-[#DCE8D6] text-xs font-mono"
                />
              </div>

              {/* Digitação Obrigatória da Senha de Administrador */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="adminPasswordConfirm"
                    className="text-xs font-bold text-[#22301E]"
                  >
                    Sua Senha de Administrador *
                  </Label>
                  <span className="text-[10px] text-red-600 font-semibold">Obrigatório</span>
                </div>
                <div className="relative">
                  <Input
                    id="adminPasswordConfirm"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Digite sua senha de login..."
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    autoFocus
                    className="h-11 rounded-xl border-[#DCE8D6] pr-10 text-xs focus-visible:ring-[#5B8C51]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E7A68] hover:text-[#22301E]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-[#6E7A68]">
                  Sua senha será validada no backend PocketBase antes de aplicar a alteração.
                </p>
              </div>

              {/* Motivo do bloqueio / desbloqueio */}
              <div className="space-y-1">
                <Label htmlFor="lockReason" className="text-xs font-semibold text-[#22301E]">
                  Motivo / Observação de Auditoria (Opcional)
                </Label>
                <Textarea
                  id="lockReason"
                  rows={2}
                  placeholder={
                    isLocked
                      ? 'Ex.: Manutenção concluída com êxito, equipe liberada.'
                      : 'Ex.: Manutenção extraordinária na infraestrutura / suspeita de segurança.'
                  }
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="rounded-xl border-[#DCE8D6] text-xs"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => setModalOpen(false)}
                className="rounded-xl border-[#DCE8D6]"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className={`rounded-xl text-white font-semibold text-xs ${
                  isLocked ? 'bg-amber-600 hover:bg-amber-700' : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {submitting ? (
                  <span className="flex items-center gap-1.5">
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Validando...
                  </span>
                ) : isLocked ? (
                  'Confirmar Desbloqueio'
                ) : (
                  'Confirmar Bloqueio Total'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Auditoria e Histórico */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <div className="h-11 w-11 rounded-2xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center mb-2 border border-[#8FB887]/40">
              <History className="h-5 w-5" />
            </div>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Auditoria de Bloqueios do Sistema
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Registro cronológico dos eventos de bloqueio total e desbloqueio do MRT Busmar.
            </DialogDescription>
          </DialogHeader>

          {/* Status Atual */}
          <div
            className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs ${
              isLocked
                ? 'bg-red-50 border-red-300 text-red-900'
                : 'bg-emerald-50 border-emerald-300 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`h-8 w-8 rounded-xl flex items-center justify-center ${
                  isLocked ? 'bg-red-200 text-red-800' : 'bg-emerald-200 text-emerald-800'
                }`}
              >
                {isLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
              </div>
              <div>
                <p className="font-bold">
                  Status Atual: {isLocked ? 'BLOQUEADO' : 'OPERACIONAL / LIBERADO'}
                </p>
                {lockData?.locked_at && (
                  <p className="text-[11px] opacity-80">
                    Último evento em {formatDate(lockData.locked_at || lockData.unlocked_at)}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3 py-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#6E7A68]">
              Últimas Ocorrências Registradas
            </h4>

            {history.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#6E7A68] bg-neutral-50 rounded-2xl border border-dashed border-[#DCE8D6]">
                Nenhum evento registrado no histórico até o momento.
              </div>
            ) : (
              <div className="space-y-2">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl bg-white border border-[#DCE8D6] text-xs space-y-1 shadow-2xs"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          item.action === 'lock'
                            ? 'bg-red-100 text-red-800 border border-red-200'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {item.action === 'lock' ? (
                          <>
                            <Lock className="h-2.5 w-2.5" /> Bloqueio
                          </>
                        ) : (
                          <>
                            <Unlock className="h-2.5 w-2.5" /> Desbloqueio
                          </>
                        )}
                      </span>
                      <span className="text-[10px] text-[#6E7A68] flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDate(item.timestamp || item.created)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[#22301E] pt-1">
                      <User className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                      <span className="font-semibold">{item.performed_by_name}</span>
                      {item.performed_by_email && (
                        <span className="text-[10px] text-[#6E7A68] font-mono">
                          ({item.performed_by_email})
                        </span>
                      )}
                    </div>

                    {item.reason && (
                      <p className="text-[11px] text-[#6E7A68] italic pl-5">"{item.reason}"</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setHistoryOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Fechar Auditoria
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
