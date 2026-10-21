import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import { useSystemLock } from '@/hooks/use-system-lock'
import {
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  AlertTriangle,
  Mail,
  MessageSquare,
  ShieldAlert,
  RotateCcw,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import {
  getLoginAttempts,
  recordFailedLoginAttempt,
  resetLoginAttempts,
  MAX_ALLOWED_ATTEMPTS,
  WARNING_ATTEMPT_THRESHOLD,
  buildPasswordResetWhatsAppUrl,
  findCollaboratorByEmail,
  normalizeEmail,
} from '@/services/authAttempts'
import { checkEmailIsBlocked } from '@/services/collaboratorLock'
import pb from '@/lib/pocketbase/client'

export default function Login() {
  const { signIn, signUp, requestPasswordReset } = useAuth()
  const { isLocked, lockData } = useSystemLock()
  const navigate = useNavigate()
  const location = useLocation()
  const { toast } = useToast()

  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('marcostraca@icloud.com')
  const [password, setPassword] = useState('Skip@Pass')
  const [name, setName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<{
    email?: string
    password?: string
    name?: string
    general?: string
  }>({})

  // Estado das tentativas de login por e-mail
  const [attemptsState, setAttemptsState] = useState(() => getLoginAttempts(email))
  const [sendingResetEmail, setSendingResetEmail] = useState(false)
  const [resetEmailSent, setResetEmailSent] = useState(false)
  const [collaboratorWhatsapp, setCollaboratorWhatsapp] = useState<string | null>(null)
  const [collaboratorName, setCollaboratorName] = useState<string | null>(null)
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [logoFailed, setLogoFailed] = useState(false)

  // Checa parâmetros de URL para mensagens de expiração/logout forçado
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const reason = params.get('reason')
    const expired = params.get('expired')

    if (reason === 'inactivity' || expired === '1') {
      setErrors({ general: 'Sessão encerrada por inatividade. Faça login novamente.' })
      toast({
        title: 'Sessão encerrada por inatividade',
        description: 'Sua sessão foi encerrada por tempo de inatividade. Entre novamente.',
        variant: 'destructive',
      })
    } else if (reason === 'schedule_day' || reason === 'schedule_time') {
      setErrors({ general: 'Acesso fora do horário permitido para este colaborador.' })
      toast({
        title: 'Acesso fora do horário permitido',
        description:
          'Sua sessão foi encerrada pois você está fora do horário ou dia de acesso configurado.',
        variant: 'destructive',
      })
    }
  }, [location.search])

  // Carrega dados da empresa (logo)
  useEffect(() => {
    getCompanyProfile()
      .then((cp) => setCompanyProfile(cp))
      .catch(() => {})
  }, [])

  // Atualiza estado de tentativas sempre que o e-mail mudar
  useEffect(() => {
    const clean = normalizeEmail(email)
    const state = getLoginAttempts(clean)
    setAttemptsState(state)
    setResetEmailSent(false)

    // Se estiver bloqueado ou com tentativas elevadas, tenta localizar dados do colaborador
    if (clean && state.attempts >= WARNING_ATTEMPT_THRESHOLD) {
      findCollaboratorByEmail(clean).then((collab) => {
        if (collab) {
          setCollaboratorWhatsapp(collab.whatsapp || collab.phone || null)
          setCollaboratorName(collab.name || null)
        } else {
          setCollaboratorWhatsapp(null)
          setCollaboratorName(null)
        }
      })
    } else {
      setCollaboratorWhatsapp(null)
      setCollaboratorName(null)
    }
  }, [email])

  const validate = () => {
    const errs: typeof errors = {}
    if (!email) {
      errs.email = 'E-mail é obrigatório'
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      errs.email = 'E-mail inválido'
    }

    if (mode === 'signup' && !name.trim()) {
      errs.name = 'Nome completo é obrigatório'
    }

    if (!password) {
      errs.password = 'Senha é obrigatória'
    } else if (password.length < 8) {
      errs.password = 'A senha deve ter no mínimo 8 caracteres'
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const cleanEmail = normalizeEmail(email)

    // Se o sistema estiver com bloqueio total ativado pelo administrador
    if (isLocked) {
      toast({
        title: 'Sistema Bloqueado',
        description: 'Sistema bloqueado pelo administrador. Tente novamente mais tarde.',
        variant: 'destructive',
      })
      setErrors({
        general: 'Sistema bloqueado pelo administrador. Tente novamente mais tarde.',
      })
      return
    }

    // Se a conta estiver bloqueada na tela por excesso de tentativas, barra a tentativa
    if (mode === 'login' && attemptsState.isLocked) {
      toast({
        title: 'Limite de tentativas atingido',
        description:
          'Esta conta atingiu 5 erros consecutivos de senha. Solicite a recuperação por e-mail ou WhatsApp.',
        variant: 'destructive',
      })
      return
    }

    setLoading(true)
    setErrors({})

    if (mode === 'login') {
      // 0. Verifica se o e-mail está bloqueado individualmente pelo administrador
      const blockCheck = await checkEmailIsBlocked(cleanEmail)
      if (blockCheck.isBlocked) {
        setLoading(false)
        const msg = `Acesso bloqueado pelo administrador. Motivo: ${
          blockCheck.reason || 'Consulte a administração da empresa.'
        }`
        setErrors({ general: msg })
        toast({
          title: 'Acesso bloqueado pelo administrador',
          description: blockCheck.reason || 'Entre em contato com a gestão para regularizar.',
          variant: 'destructive',
        })
        return
      }

      // 0.1 Verifica restrições de dias e horários no login (exceto administrador)
      try {
        const adminEmails = ['admin@busmar.com.br', 'marcostraca@icloud.com']
        if (!adminEmails.includes(cleanEmail)) {
          const sellerRecords = await pb.collection('sellers').getFullList({
            filter: `email = "${cleanEmail}"`,
          })
          if (sellerRecords.length > 0) {
            const collab = sellerRecords[0]
            const now = new Date()
            const currentDay = now.getDay()

            let allowedDaysList: number[] = []
            if (collab.allowed_days) {
              try {
                const arr = JSON.parse(collab.allowed_days)
                if (Array.isArray(arr)) allowedDaysList = arr.map(Number)
              } catch {
                allowedDaysList = []
              }
            }

            if (allowedDaysList.length > 0 && !allowedDaysList.includes(currentDay)) {
              setLoading(false)
              const msg =
                'Acesso fora do horário permitido (dia não autorizado para este colaborador).'
              setErrors({ general: msg })
              toast({
                title: 'Acesso fora do horário permitido',
                description:
                  'Seu usuário não tem autorização para acessar o sistema no dia de hoje.',
                variant: 'destructive',
              })
              return
            }

            const currentHours = String(now.getHours()).padStart(2, '0')
            const currentMinutes = String(now.getMinutes()).padStart(2, '0')
            const currentTimeStr = `${currentHours}:${currentMinutes}`

            if (collab.allowed_start && currentTimeStr < collab.allowed_start) {
              setLoading(false)
              const msg = `Acesso fora do horário permitido. Início autorizado a partir das ${collab.allowed_start}.`
              setErrors({ general: msg })
              toast({
                title: 'Acesso fora do horário permitido',
                description: msg,
                variant: 'destructive',
              })
              return
            }

            if (collab.allowed_end && currentTimeStr > collab.allowed_end) {
              setLoading(false)
              const msg = `Acesso fora do horário permitido. Término autorizado até as ${collab.allowed_end}.`
              setErrors({ general: msg })
              toast({
                title: 'Acesso fora do horário permitido',
                description: msg,
                variant: 'destructive',
              })
              return
            }
          }
        }
      } catch (errCheck) {
        console.warn('Erro ao validar regras de acesso no login:', errCheck)
      }

      const { error } = await signIn(cleanEmail, password)
      setLoading(false)

      if (error) {
        if (error.isBlocked) {
          setErrors({ general: error.message || 'Acesso bloqueado pelo administrador.' })
          toast({
            title: 'Acesso bloqueado pelo administrador',
            description: error.reason || 'Consulte o administrador da empresa.',
            variant: 'destructive',
          })
          return
        }
        // Incrementa o contador de erros no dispositivo para este e-mail
        const updated = recordFailedLoginAttempt(cleanEmail)
        setAttemptsState(updated)

        // Busca dados adicionais do colaborador para suporte via WhatsApp se necessário
        findCollaboratorByEmail(cleanEmail).then((collab) => {
          if (collab) {
            setCollaboratorWhatsapp(collab.whatsapp || collab.phone || null)
            setCollaboratorName(collab.name || null)
          }
        })

        // Mensagens conforme regra de negócio:
        // 1º e 2º erros: mensagem genérica de credenciais inválidas.
        // 3º erro: "Faltam mais duas tentativas. Após a 5ª, será necessário recuperar a senha."
        // 4º erro: credenciais inválidas + contador restante ("Resta apenas 1 tentativa").
        // 5º erro (ou posterior): bloqueio obrigatório com instrução de recuperação.
        if (updated.isLocked) {
          setErrors({
            general:
              'Você errou a senha 5 vezes. Por segurança, é obrigatório solicitar a recuperação da senha abaixo.',
          })
          toast({
            title: 'Tentativas esgotadas',
            description:
              'Limite de 5 tentativas atingido. Escolha receber por E-mail ou WhatsApp para redefinir.',
            variant: 'destructive',
          })
        } else if (updated.attempts === 3) {
          setErrors({
            general:
              'Credenciais inválidas. Faltam mais duas tentativas. Após a 5ª, será necessário recuperar a senha.',
          })
          toast({
            title: 'Atenção às tentativas',
            description:
              'Faltam mais duas tentativas. Após a 5ª, será necessário recuperar a senha.',
            variant: 'destructive',
          })
        } else if (updated.attempts === 4) {
          setErrors({
            general:
              'Credenciais inválidas. Resta apenas 1 tentativa antes do bloqueio para recuperação.',
          })
          toast({
            title: 'Última tentativa!',
            description: 'Resta apenas mais 1 tentativa antes da recuperação obrigatória.',
            variant: 'destructive',
          })
        } else {
          setErrors({ general: 'E-mail ou senha incorretos' })
          toast({
            title: 'Falha no login',
            description: 'E-mail ou senha incorretos. Verifique suas credenciais.',
            variant: 'destructive',
          })
        }
      } else {
        // Sucesso: zera o contador de tentativas
        resetLoginAttempts(cleanEmail)
        setAttemptsState({
          email: cleanEmail,
          attempts: 0,
          isLocked: false,
          remainingAttempts: MAX_ALLOWED_ATTEMPTS,
        })

        toast({
          title: 'Bem-vindo(a)!',
          description: 'Acesso realizado com sucesso.',
        })
        const from = (location.state as any)?.from?.pathname || '/painel'
        navigate(from, { replace: true })
      }
    } else {
      const { error } = await signUp(cleanEmail, password, name.trim())
      setLoading(false)
      if (error) {
        setErrors({ general: error.message || 'Erro ao criar conta. Tente outro e-mail.' })
        toast({
          title: 'Erro ao cadastrar',
          description: 'Não foi possível concluir o cadastro.',
          variant: 'destructive',
        })
      } else {
        toast({
          title: 'Conta criada com sucesso!',
          description: 'Bem-vindo ao MRT Busmar App.',
        })
        navigate('/painel', { replace: true })
      }
    }
  }

  // Envio de redefinição por E-mail
  const handleRecoverViaEmail = async () => {
    const cleanEmail = normalizeEmail(email)
    if (!cleanEmail) {
      toast({
        title: 'Informe seu e-mail',
        description: 'Digite o e-mail no campo acima para solicitar a recuperação.',
        variant: 'destructive',
      })
      return
    }

    setSendingResetEmail(true)
    try {
      const { error } = await requestPasswordReset(cleanEmail)
      if (error) {
        toast({
          title: 'Erro ao enviar e-mail',
          description:
            'Não foi possível enviar o e-mail de redefinição. Verifique seu e-mail ou use o canal WhatsApp.',
          variant: 'destructive',
        })
      } else {
        setResetEmailSent(true)
        toast({
          title: 'E-mail enviado!',
          description: `Instruções de redefinição foram encaminhadas para ${cleanEmail}.`,
        })
      }
    } catch (err: any) {
      toast({
        title: 'Erro no serviço de e-mail',
        description: err?.message || 'Falha ao solicitar redefinição.',
        variant: 'destructive',
      })
    } finally {
      setSendingResetEmail(false)
    }
  }

  // Envio / Abertura de recuperação via WhatsApp
  const handleRecoverViaWhatsApp = () => {
    const cleanEmail = normalizeEmail(email)
    if (!cleanEmail) {
      toast({
        title: 'Informe seu e-mail',
        description: 'Digite seu e-mail para identificação no suporte.',
        variant: 'destructive',
      })
      return
    }

    const { url, phoneFormatted } = buildPasswordResetWhatsAppUrl({
      phoneOrWa: collaboratorWhatsapp || undefined,
      name: collaboratorName || undefined,
      email: cleanEmail,
      source: 'login_blocked',
    })

    if (!collaboratorWhatsapp) {
      toast({
        title: 'WhatsApp não vinculado',
        description:
          'Seu número direto não foi localizado no cadastro. O WhatsApp abrirá para você enviar ao suporte ou administrador.',
      })
    } else {
      toast({
        title: 'Abrindo WhatsApp...',
        description: `Conversa iniciada para o número ${phoneFormatted}.`,
      })
    }

    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  const fillDemoCredentials = () => {
    setEmail('marcostraca@icloud.com')
    setPassword('Skip@Pass')
    setMode('login')
  }

  // Permite ao usuário tentar novamente limpando a trava do dispositivo
  const handleManualResetAttempts = () => {
    const clean = normalizeEmail(email)
    resetLoginAttempts(clean)
    setAttemptsState({
      email: clean,
      attempts: 0,
      isLocked: false,
      remainingAttempts: MAX_ALLOWED_ATTEMPTS,
    })
    setErrors({})
    toast({
      title: 'Contador reiniciado',
      description: 'Você pode tentar realizar o login novamente.',
    })
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#E8F2E4] via-[#F4F8F2] to-[#D6E8CF]">
      <div className="w-full max-w-md bg-white rounded-[24px] shadow-[0_8px_30px_rgba(91,140,81,0.16)] border border-[#DCE8D6] p-8 sm:p-10 transition-all">
        {/* Logo Minha Empresa com Fallback para Monograma MB */}
        <div className="flex flex-col items-center text-center mb-6">
          {(() => {
            const logoUrl = getCompanyLogoUrl(companyProfile)
            if (logoUrl && !logoFailed) {
              return (
                <div className="flex items-center justify-center bg-white rounded-2xl p-2.5 shadow-sm border border-[#DCE8D6] mb-3 max-w-[240px] max-h-20">
                  <img
                    src={logoUrl}
                    alt={companyProfile?.legal_name || 'Logo'}
                    onError={() => setLogoFailed(true)}
                    className="max-h-16 w-auto max-w-full object-contain"
                  />
                </div>
              )
            }
            return (
              <div className="h-16 w-16 rounded-full bg-[#5B8C51] text-white flex items-center justify-center shadow-md mb-3 border-2 border-[#8FB887]">
                <span className="font-serif italic font-bold text-2xl tracking-tight">MB</span>
              </div>
            )
          })()}
          <div className="h-0.5 w-12 bg-[#8FB887] my-2 rounded-full opacity-60" />
          <p className="text-sm font-medium text-[#6E7A68]">
            {mode === 'login' ? 'Acesso de Colaboradores & Gestores' : 'Crie sua conta de acesso'}
          </p>
        </div>

        {/* BANNER DE BLOQUEIO TOTAL DO SISTEMA QUANDO ATIVO */}
        {isLocked ? (
          <div className="mb-5 rounded-2xl bg-red-950/90 border-2 border-red-500 p-4 text-xs text-white space-y-2 shadow-lg">
            <div className="flex items-center gap-2 font-bold text-red-200">
              <ShieldAlert className="h-5 w-5 text-red-400 shrink-0" />
              <span className="text-sm">Sistema bloqueado pelo administrador</span>
            </div>
            <p className="text-[11px] text-red-100/90 leading-relaxed">
              O acesso a novos logins e operações está suspenso temporariamente. Tente novamente
              mais tarde.
            </p>
            {lockData?.reason && (
              <p className="text-[10px] text-red-200/80 italic bg-black/30 p-2 rounded-xl">
                Motivo: {lockData.reason}
              </p>
            )}
          </div>
        ) : (
          /* Mensagem Institucional */
          <div className="bg-[#F4F8F2] border border-[#DCE8D6] rounded-xl p-3 mb-5 text-center space-y-1">
            <p className="text-xs text-[#3F6B37] font-medium italic font-serif">
              "Precisão e qualidade em cada corte."
            </p>
            <p className="text-[11px] text-[#556350]">
              Entre com o seu <strong>e-mail corporativo</strong> e a{' '}
              <strong>senha cadastrada</strong> pelo administrador.
            </p>
          </div>
        )}

        {/* ALERTA PROGRESSIVO DE TENTATIVAS (a partir da 3ª tentativa errada) */}
        {mode === 'login' &&
          attemptsState.attempts >= WARNING_ATTEMPT_THRESHOLD &&
          !attemptsState.isLocked && (
            <div className="mb-4 rounded-2xl bg-amber-50 border border-amber-300 p-3.5 text-xs text-amber-900 space-y-1">
              <div className="flex items-center gap-2 font-bold text-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  {attemptsState.attempts === 3
                    ? 'Faltam mais duas tentativas!'
                    : 'Atenção: Resta apenas 1 tentativa!'}
                </span>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                {attemptsState.attempts === 3
                  ? 'Você realizou 3 tentativas incorretas. Faltam mais duas tentativas. Após a 5ª, será necessário recuperar a senha.'
                  : 'Restam apenas 1 tentativa. Na próxima tentativa incorreta, a tela exigirá a recuperação de senha.'}
              </p>
              <div className="pt-1 flex items-center justify-between text-[10px] font-semibold text-amber-900">
                <span>
                  Tentativas: {attemptsState.attempts} de {MAX_ALLOWED_ATTEMPTS}
                </span>
                <span className="text-[#5B8C51] font-bold">
                  Restam {attemptsState.remainingAttempts}{' '}
                  {attemptsState.remainingAttempts === 1 ? 'tentativa' : 'tentativas'}
                </span>
              </div>
            </div>
          )}

        {/* PAINEL DE BLOQUEIO E RECUPERAÇÃO OBRIGATÓRIA (5ª tentativa ou mais) */}
        {mode === 'login' && attemptsState.isLocked && (
          <div className="mb-5 rounded-2xl bg-[#FFF5F3] border-2 border-[#F5C2BC] p-4 text-xs text-[#22301E] space-y-3 shadow-xs">
            <div className="flex items-start gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-[#FDE8E5] text-[#C76A5A] flex items-center justify-center shrink-0">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-[#C76A5A]">
                  Recuperação de Senha Obrigatória
                </h4>
                <p className="text-[11px] text-[#6E7A68] mt-0.5 leading-relaxed">
                  Limite de <strong>5 tentativas consecutivas</strong> atingido para o e-mail{' '}
                  <span className="font-mono font-semibold text-[#22301E]">
                    {normalizeEmail(email)}
                  </span>
                  . Por segurança, escolha o canal para redefinir sua senha:
                </p>
              </div>
            </div>

            {resetEmailSent && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 flex items-center gap-2">
                <Mail className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>E-mail de redefinição enviado! Verifique sua caixa de entrada e spam.</span>
              </div>
            )}

            {/* ESCOLHA DO CANAL DE REENVIO DE SENHA */}
            <div className="pt-1 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#556350]">
                Escolha o canal de reenvio:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {/* Opção 1: E-mail */}
                <Button
                  type="button"
                  variant="outline"
                  disabled={sendingResetEmail}
                  onClick={handleRecoverViaEmail}
                  className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold text-[#3F6B37] hover:bg-[#EDF4E9] flex items-center justify-center gap-2 shadow-2xs"
                >
                  <Mail className="h-4 w-4 text-[#5B8C51]" />
                  <span>{sendingResetEmail ? 'Enviando...' : 'Por E-mail'}</span>
                </Button>

                {/* Opção 2: WhatsApp */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRecoverViaWhatsApp}
                  className="h-10 rounded-xl border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-900 flex items-center justify-center gap-2 shadow-2xs"
                >
                  <MessageSquare className="h-4 w-4 text-emerald-600" />
                  <span>Por WhatsApp</span>
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </Button>
              </div>

              {collaboratorWhatsapp ? (
                <p className="text-[10px] text-[#6E7A68]">
                  WhatsApp vinculado: <span className="font-mono">{collaboratorWhatsapp}</span>
                </p>
              ) : (
                <p className="text-[10px] text-[#6E7A68]">
                  O link de WhatsApp abrirá com mensagem pré-configurada para envio ao suporte.
                </p>
              )}

              <div className="pt-2 border-t border-[#F5C2BC]/50 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleManualResetAttempts}
                  className="inline-flex items-center gap-1 text-[11px] text-[#6E7A68] hover:text-[#22301E] underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  Lembrei minha senha, tentar de novo
                </button>
                <Link
                  to="/forgot-password"
                  className="text-[11px] font-semibold text-[#5B8C51] hover:underline"
                >
                  Página de recuperação
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Mensagem Geral de Erro */}
        {errors.general && !attemptsState.isLocked && (
          <div className="mb-4 rounded-xl bg-[#FDF2F0] border border-[#F5C2BC] p-3 text-xs text-[#C76A5A] font-medium text-center">
            {errors.general}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-xs font-semibold text-[#22301E]">
                Nome completo
              </Label>
              <Input
                id="name"
                type="text"
                placeholder="Ex.: João da Silva"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] focus-visible:ring-[#8FB887] focus-visible:border-[#5B8C51]"
              />
              {errors.name && (
                <p className="text-[11px] text-[#C76A5A] font-medium">{errors.name}</p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="email" className="text-xs font-semibold text-[#22301E]">
                E-mail do Colaborador
              </Label>
              {attemptsState.attempts > 0 && !attemptsState.isLocked && (
                <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  {attemptsState.attempts} de {MAX_ALLOWED_ATTEMPTS} erros
                </span>
              )}
            </div>
            <Input
              id="email"
              type="email"
              placeholder="colaborador@mrtbusmar.com.br"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 rounded-xl border-[#DCE8D6] focus-visible:ring-[#8FB887] focus-visible:border-[#5B8C51]"
            />
            {errors.email && (
              <p className="text-[11px] text-[#C76A5A] font-medium">{errors.email}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-xs font-semibold text-[#22301E]">
                Senha
              </Label>
              {mode === 'login' && (
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-[#5B8C51] hover:text-[#3F6B37] hover:underline"
                >
                  Esqueci minha senha
                </Link>
              )}
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                disabled={attemptsState.isLocked && mode === 'login'}
                onChange={(e) => setPassword(e.target.value)}
                className={`h-11 rounded-xl border-[#DCE8D6] pr-10 focus-visible:ring-[#8FB887] focus-visible:border-[#5B8C51] ${
                  attemptsState.isLocked && mode === 'login'
                    ? 'bg-neutral-100 opacity-60 cursor-not-allowed'
                    : ''
                }`}
              />
              <button
                type="button"
                disabled={attemptsState.isLocked && mode === 'login'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E7A68] hover:text-[#22301E] disabled:opacity-40"
                aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-[11px] text-[#C76A5A] font-medium">{errors.password}</p>
            )}
            {attemptsState.isLocked && mode === 'login' && (
              <p className="text-[11px] text-[#C76A5A] font-medium">
                Digitação de senha bloqueada após 5 tentativas. Utilize a recuperação acima.
              </p>
            )}
          </div>

          <Button
            type="submit"
            disabled={loading || isLocked || (attemptsState.isLocked && mode === 'login')}
            className={`w-full h-11 rounded-xl font-semibold transition-all mt-2 disabled:opacity-50 ${
              isLocked
                ? 'bg-red-800 text-white cursor-not-allowed shadow-none'
                : 'bg-[#5B8C51] hover:bg-[#3F6B37] text-white shadow-[0_4px_14px_rgba(91,140,81,0.3)]'
            }`}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Processando...
              </span>
            ) : isLocked ? (
              <span className="flex items-center justify-center gap-2">
                <ShieldAlert className="h-4 w-4" />
                Sistema Bloqueado
              </span>
            ) : mode === 'login' ? (
              attemptsState.isLocked ? (
                'Recuperação de Senha Necessária'
              ) : (
                <span className="flex items-center justify-center gap-2">
                  Entrar no Sistema
                  <ArrowRight className="h-4 w-4" />
                </span>
              )
            ) : (
              'Criar Conta'
            )}
          </Button>
        </form>

        {/* Alternância Login / Cadastro */}
        <div className="mt-6 pt-4 border-t border-[#DCE8D6] text-center">
          {mode === 'login' ? (
            <p className="text-xs text-[#6E7A68]">
              Não possui acesso?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup')
                  setErrors({})
                }}
                className="font-semibold text-[#5B8C51] hover:text-[#3F6B37] hover:underline"
              >
                Cadastre-se
              </button>
            </p>
          ) : (
            <p className="text-xs text-[#6E7A68]">
              Já tem uma conta?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setErrors({})
                }}
                className="font-semibold text-[#5B8C51] hover:text-[#3F6B37] hover:underline"
              >
                Entrar com e-mail
              </button>
            </p>
          )}

          {/* Atalho para credenciais de demonstração */}
          <button
            type="button"
            onClick={fillDemoCredentials}
            className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#5B8C51] bg-[#EDF4E9] hover:bg-[#DCE8D6] px-3 py-1.5 rounded-full transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Usar usuário de demonstração (marcostraca@icloud.com)
          </button>
        </div>
      </div>
    </div>
  )
}
