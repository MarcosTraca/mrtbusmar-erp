import { useState, useEffect, useRef, useCallback } from 'react'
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
  ArrowRight,
  AlertTriangle,
  Mail,
  ShieldAlert,
  RotateCcw,
  Clock,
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
  findCollaboratorByEmail,
  normalizeEmail,
} from '@/services/authAttempts'
import { checkEmailIsBlocked } from '@/services/collaboratorLock'
import { checkCollaboratorSchedule } from '@/services/accessControl'
import { registrarPontoLogin } from '@/services/timeTracking'
import { getUserCanonicalRole } from '@/services/rolePermissions'
import { clearLoginAutofill } from '@/lib/loginAutofill'
import pb from '@/lib/pocketbase/client'

export default function Login() {
  const { signIn, signUp, requestPasswordReset } = useAuth()
  const { isLocked, lockData } = useSystemLock()
  const navigate = useNavigate()
  const location = useLocation()
  const { toast } = useToast()

  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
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
  const [collaboratorName, setCollaboratorName] = useState<string | null>(null)
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [logoFailed, setLogoFailed] = useState(false)

  const emailFieldRef = useRef<HTMLInputElement | null>(null)
  const passwordFieldRef = useRef<HTMLInputElement | null>(null)

  // [0.0.1227] TRUQUE DO READONLY contra o autofill do Chrome: os campos de
  // e-mail e senha iniciam com readOnly — o Chrome/gerenciador de senhas NÃO
  // escreve em campos readonly, então a credencial salva da máquina não entra
  // nem no DOM. O readOnly é removido na PRIMEIRA interação (focus/pointerdown/
  // keydown/change — eventos discretos, o React re-renderiza antes do próximo
  // evento, então o clique/tecla que destrava é o mesmo que permite digitar) —
  // sem campo "morto": readonly não impede o foco. Depois de destravado, aceitar
  // uma sugestão do gerenciador funciona normalmente e NADA digitado é apagado.
  const [fieldsUnlocked, setFieldsUnlocked] = useState(false)
  const unlockFields = useCallback(() => {
    setFieldsUnlocked((unlocked) => (unlocked ? unlocked : true))
  }, [])

  // Destrava também em QUALQUER interação com a página (mesmos eventos da
  // limpeza do loginAutofill): cobre o caso de o usuário navegar por Tab ou
  // clicar em outro lugar antes de ir ao campo. O autofill do Chrome acontece
  // no carregamento, SEM interação — quando há interação, ele não repete.
  useEffect(() => {
    if (fieldsUnlocked) return
    const opts = { capture: true, passive: true } as AddEventListenerOptions
    window.addEventListener('keydown', unlockFields, opts)
    window.addEventListener('pointerdown', unlockFields, opts)
    window.addEventListener('touchstart', unlockFields, opts)
    return () => {
      window.removeEventListener('keydown', unlockFields, opts)
      window.removeEventListener('pointerdown', unlockFields, opts)
      window.removeEventListener('touchstart', unlockFields, opts)
    }
  }, [fieldsUnlocked, unlockFields])

  // Checa parâmetros de URL para mensagens de expiração/logout forçado
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const reason = params.get('reason')
    const expired = params.get('expired')

    if (reason === 'inactivity' || expired === '1') {
      setErrors({
        general: 'SUA SESSÃO FOI ENCERRADA POR TEMPO DE INATIVIDADE. FAÇA LOGIN NOVAMENTE.',
      })
      toast({
        title: 'SESSÃO ENCERRADA POR INATIVIDADE',
        description: 'SUA SESSÃO FOI ENCERRADA POR TEMPO DE INATIVIDADE. ENTRE NOVAMENTE.',
        variant: 'destructive',
      })
    } else if (reason === 'lunch') {
      setErrors({
        general:
          'HORÁRIO DE ALMOÇO: O ACESSO AO SISTEMA ESTÁ PAUSADO E RETORNARÁ QUANDO COMPLETAR OS 60 MINUTOS OBRIGATÓRIOS.',
      })
      toast({
        title: 'HORÁRIO DE ALMOÇO',
        description:
          'O ACESSO AO SISTEMA ESTÁ PAUSADO E RETORNARÁ QUANDO COMPLETAR OS 60 MINUTOS OBRIGATÓRIOS.',
        variant: 'destructive',
      })
    } else if (reason === 'schedule_day' || reason === 'schedule_time') {
      setErrors({ general: 'ACESSO FORA DO HORÁRIO PERMITIDO PARA ESTE COLABORADOR.' })
      toast({
        title: 'ACESSO FORA DO HORÁRIO PERMITIDO',
        description:
          'SUA SESSÃO FOI ENCERRADA POIS VOCÊ ESTÁ FORA DO HORÁRIO OU DIA DE ACESSO CONFIGURADO.',
        variant: 'destructive',
      })
    }
  }, [location.search])

  // [0.0.1226] Campos de login SEMPRE em branco: a tela inicia os estados React
  // com '', mas o AUTOFILL do navegador escreve a credencial salva da máquina
  // direto no DOM por trás do React (o estado segue vazio, o campo exibe o
  // e-mail/nome do colaborador). A limpeza roda nas primeiras passadas após a
  // montagem e para na primeira interação — quem aceitar uma sugestão do
  // gerenciador depois disso mantém o valor digitado/escolhido.
  useEffect(() => {
    return clearLoginAutofill([emailFieldRef.current, passwordFieldRef.current])
  }, [mode])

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
          setCollaboratorName(collab.name || null)
        } else {
          setCollaboratorName(null)
        }
      })
    } else {
      setCollaboratorName(null)
    }
  }, [email])

  const validate = () => {
    const errs: typeof errors = {}
    if (!email) {
      errs.email = 'E-MAIL É OBRIGATÓRIO'
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      errs.email = 'E-MAIL INVÁLIDO'
    }

    if (mode === 'signup' && !name.trim()) {
      errs.name = 'NOME COMPLETO É OBRIGATÓRIO'
    }

    if (!password) {
      errs.password = 'SENHA É OBRIGATÓRIA'
    } else if (password.length < 6) {
      errs.password =
        'A SENHA DEVE CONTER NO MÍNIMO 6 DÍGITOS, PODENDO COMBINAR MAIÚSCULAS, MINÚSCULAS, NÚMEROS E CARACTERES ESPECIAIS.'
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
        title: 'LIMITE DE TENTATIVAS ATINGIDO',
        description:
          'ESTA CONTA ATINGIU 5 ERROS CONSECUTIVOS DE SENHA. SOLICITE A RECUPERAÇÃO POR E-MAIL.',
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
        const isAdminUser =
          cleanEmail === 'marcostraca@icloud.com' ||
          cleanEmail === 'marcos@mrtbusmar.com.br' ||
          cleanEmail === 'admin@busmar.com.br' ||
          cleanEmail.includes('admin')

        if (!isAdminUser) {
          const sellerRecords = await pb.collection('sellers').getFullList({
            filter: `email = "${cleanEmail}"`,
          })
          if (sellerRecords.length > 0) {
            const collab = sellerRecords[0]
            const scheduleCheck = checkCollaboratorSchedule(collab as any, cleanEmail)
            if (!scheduleCheck.allowed) {
              setLoading(false)
              const msg = (
                scheduleCheck.reason || 'ACESSO FORA DO HORÁRIO PERMITIDO PARA ESTE COLABORADOR.'
              ).toUpperCase()
              setErrors({ general: msg })
              toast({
                title: scheduleCheck.isLunchBlock
                  ? 'HORÁRIO DE ALMOÇO'
                  : 'ACESSO FORA DO HORÁRIO PERMITIDO',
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

      const { error, user: loggedUser } = await signIn(cleanEmail, password)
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
        // Incrementa o contador de erros (dispositivo + servidor PocketBase)
        const updated = await recordFailedLoginAttempt(cleanEmail)
        setAttemptsState(updated)

        // Busca dados adicionais do colaborador
        findCollaboratorByEmail(cleanEmail).then((collab) => {
          if (collab) {
            setCollaboratorName(collab.name || null)
          }
        })

        // Se o usuário for administrador e enviou reset automático no 5º erro
        if (updated.isAdmin && updated.adminResetEmailSent) {
          setResetEmailSent(true)
          setErrors({
            general:
              'VOCÊ ERROU A SENHA DESTE ADMINISTRADOR 5 VEZES CONSECUTIVAS. UM E-MAIL COM O LINK DE REDEFINIÇÃO DE SENHA FOI ENVIADO AUTOMATICAMENTE PARA A SUA CAIXA DE ENTRADA.',
          })
          toast({
            title: 'E-MAIL DE REDEFINIÇÃO ENVIADO!',
            description:
              'LIMITE DE 5 ERROS DO ADMINISTRADOR ATINGIDO. E-MAIL DE REDEFINIÇÃO ENVIADO AUTOMATICAMENTE.',
          })
        } else if (updated.isLocked) {
          setErrors({
            general:
              'VOCÊ ERROU A SENHA 5 VEZES. POR SEGURANÇA, É OBRIGATÓRIO SOLICITAR A RECUPERAÇÃO DA SENHA ABAIXO.',
          })
          toast({
            title: 'TENTATIVAS ESGOTADAS',
            description: 'LIMITE DE 5 TENTATIVAS ATINGIDO. SOLICITE A REDEFINIÇÃO POR E-MAIL.',
            variant: 'destructive',
          })
        } else if (updated.attempts === 3) {
          setErrors({
            general:
              'CREDENCIAS INVÁLIDAS. FALTAM MAIS DUAS TENTATIVAS. APÓS A 5ª, SERÁ NECESSÁRIO RECUPERAR A SENHA.',
          })
          toast({
            title: 'ATENÇÃO ÀS TENTATIVAS',
            description:
              'FALTAM MAIS DUAS TENTATIVAS. APÓS A 5ª, SERÁ NECESSÁRIO RECUPERAR A SENHA.',
            variant: 'destructive',
          })
        } else if (updated.attempts === 4) {
          setErrors({
            general:
              'CREDENCIAS INVÁLIDAS. RESTA APENAS 1 TENTATIVA ANTES DO BLOQUEIO PARA RECUPERAÇÃO.',
          })
          toast({
            title: 'ÚLTIMA TENTATIVA!',
            description: 'RESTA APENAS MAIS 1 TENTATIVA ANTES DA RECUPERAÇÃO OBRIGATÓRIA.',
            variant: 'destructive',
          })
        } else {
          setErrors({ general: 'E-MAIL OU SENHA INCORRETOS.' })
          toast({
            title: 'FALHA NO LOGIN',
            description: 'E-MAIL OU SENHA INCORRETOS. VERIFIQUE SUAS CREDENCIAIS.',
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

        // PONTO AUTOMÁTICO NO LOGIN (silencioso): registra entrada etc. com as
        // regras do cartão de ponto; colaborador identificado pelo e-mail do login.
        // Aguardado com teto de 2,5s ANTES da navegação (window.location.href
        // recarrega a página e cancelaria a requisição em voo).
        await Promise.race([
          registrarPontoLogin(),
          new Promise((resolve) => setTimeout(resolve, 2500)),
        ])

        toast({
          title: 'Bem-vindo(a)!',
          description: 'Acesso realizado com sucesso.',
        })
        // [0.0.831] FLUXO DE ENTRADA POR CARGO: todos os colaboradores vão para
        // o /painel; somente PRODUÇÃO cai primeiro na tela do PIN do ponto
        // (kiosque) e, após bater o ponto, segue AUTOMATICAMENTE para o /painel.
        let from = (location.state as any)?.from?.pathname || '/painel'
        // Limpa qualquer marca de um login anterior nesta aba
        try {
          sessionStorage.removeItem('mrt_pos_login_ponto')
        } catch {
          /* intentionally ignored */
        }
        try {
          const isAdm = Boolean((pb.authStore.model as any)?.is_admin)
          if (!isAdm) {
            // Mesmo critério de cargo do RoleRouteGuard (vínculo por user_account/e-mail,
            // cargo e departamento normalizados): PRODUÇÃO passa pelo PIN antes do painel.
            const canonical = await getUserCanonicalRole((loggedUser ?? pb.authStore.model) as any)
            if (canonical === 'PRODUÇÃO') {
              sessionStorage.setItem('mrt_pos_login_ponto', '1')
              from = '/ponto'
            }
          }
        } catch {
          // fallback silencioso: segue para /painel
        }
        // Transição limpa de sessão: garante que guards, tema e rotas inicializem
        // com o estado completo de autenticação hidratado, eliminando tela branca pós-login.
        try {
          window.location.href = from
        } catch {
          navigate(from, { replace: true })
        }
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
        try {
          window.location.href = '/painel'
        } catch {
          navigate('/painel', { replace: true })
        }
      }
    }
  }

  // Envio de redefinição por E-mail
  const handleRecoverViaEmail = async () => {
    const cleanEmail = normalizeEmail(email)
    if (!cleanEmail) {
      toast({
        title: 'INFORME SEU E-MAIL',
        description: 'DIGITE O E-MAIL NO CAMPO ACIMA PARA SOLICITAR A RECUPERAÇÃO.',
        variant: 'destructive',
      })
      return
    }

    setSendingResetEmail(true)
    try {
      const { error } = await requestPasswordReset(cleanEmail)
      if (error) {
        toast({
          title: 'ERRO AO ENVIAR E-MAIL',
          description:
            'NÃO FOI POSSÍVEL ENVIAR O E-MAIL DE REDEFINIÇÃO. PROCURE O ADMINISTRADOR DO SISTEMA.',
          variant: 'destructive',
        })
      } else {
        setResetEmailSent(true)
        toast({
          title: 'INSTRUÇÕES ENVIADAS',
          description:
            'SE O E-MAIL ESTIVER CADASTRADO, VOCÊ RECEBERÁ AS INSTRUÇÕES DE REDEFINIÇÃO.',
        })
      }
    } catch (err: any) {
      toast({
        title: 'ERRO NO SERVIÇO DE E-MAIL',
        description: (err?.message || 'FALHA AO SOLICITAR REDEFINIÇÃO.').toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setSendingResetEmail(false)
    }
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
    <div className="min-h-screen w-full flex items-center justify-center p-3 sm:p-4 bg-gradient-to-br from-[#E1EDF5] via-[#F2F7FA] to-[#D3E3F0]">
      <div className="w-full max-w-md bg-white rounded-2xl sm:rounded-[24px] shadow-[0_8px_30px_rgba(32,112,160,0.16)] border border-[#D6E3EE] p-5 sm:p-8 md:p-10 transition-all">
        {/* Logo Minha Empresa com Fallback para Monograma MB */}
        <div className="flex flex-col items-center text-center mb-6">
          {(() => {
            const logoUrl = getCompanyLogoUrl(companyProfile)
            if (logoUrl && !logoFailed) {
              return (
                <div className="flex items-center justify-center bg-white rounded-2xl p-2.5 shadow-sm border border-[#D6E3EE] mb-3 max-w-[240px] max-h-20">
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
              <div className="h-16 w-16 rounded-full bg-[#2070A0] text-white flex items-center justify-center shadow-md mb-3 border-2 border-[#2070A0]">
                <span className="font-serif italic font-bold text-2xl tracking-tight">MB</span>
              </div>
            )
          })()}
          <div className="h-0.5 w-12 bg-[#2070A0] my-2 rounded-full opacity-60" />
          <p className="text-sm font-medium text-[#5A6D80]">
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
          <div className="bg-[#F2F7FA] border border-[#D6E3EE] rounded-xl p-3 mb-5 text-center space-y-1">
            <p className="text-xs text-[#2070A0] font-medium italic font-serif">
              "Precisão e qualidade em cada corte."
            </p>
            <p className="text-[11px] text-[#5A6D80]">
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
                <span className="uppercase">
                  {attemptsState.attempts === 3
                    ? 'FALTAM MAIS DUAS TENTATIVAS!'
                    : 'ATENÇÃO: RESTA APENAS 1 TENTATIVA!'}
                </span>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed uppercase">
                {attemptsState.attempts === 3
                  ? 'VOCÊ REALIZOU 3 TENTATIVAS INCORRETAS. FALTAM MAIS DUAS TENTATIVAS. APÓS A 5ª, SERÁ NECESSÁRIO RECUPERAR A SENHA.'
                  : 'RESTA APENAS 1 TENTATIVA. NA PRÓXIMA TENTATIVA INCORRETA, A TELA EXIGIRÁ A RECUPERAÇÃO DE SENHA.'}
              </p>
              <div className="pt-1 flex items-center justify-between text-[10px] font-semibold text-amber-900 uppercase">
                <span>
                  TENTATIVAS: {attemptsState.attempts} DE {MAX_ALLOWED_ATTEMPTS}
                </span>
                <span className="text-[#2070A0] font-bold">
                  RESTAM {attemptsState.remainingAttempts}{' '}
                  {attemptsState.remainingAttempts === 1 ? 'TENTATIVA' : 'TENTATIVAS'}
                </span>
              </div>
            </div>
          )}

        {/* PAINEL DE BLOQUEIO E RECUPERAÇÃO OBRIGATÓRIA (5ª tentativa ou mais) */}
        {mode === 'login' && attemptsState.isLocked && (
          <div className="mb-5 rounded-2xl bg-[#FFF5F3] border-2 border-[#F5C2BC] p-4 text-xs text-[#1B2A38] space-y-3 shadow-xs">
            <div className="flex items-start gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-[#FDE8E5] text-[#C76A5A] flex items-center justify-center shrink-0">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-[#C76A5A] uppercase">
                  RECUPERAÇÃO DE SENHA OBRIGATÓRIA
                </h4>
                <p className="text-[11px] text-[#5A6D80] mt-0.5 leading-relaxed uppercase">
                  LIMITE DE <strong>5 TENTATIVAS CONSECUTIVAS</strong> ATINGIDO PARA O E-MAIL{' '}
                  <span className="font-mono font-semibold text-[#1B2A38]">
                    {normalizeEmail(email)}
                  </span>
                  . POR SEGURANÇA, SOLICITE A REDEFINIÇÃO DA SUA SENHA POR E-MAIL:
                </p>
              </div>
            </div>

            {resetEmailSent && (
              <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-[11px] text-sky-800 flex items-center gap-2 uppercase font-bold">
                <Mail className="h-4 w-4 text-[#2070A0] shrink-0" />
                <span>E-MAIL DE REDEFINIÇÃO ENVIADO! VERIFIQUE SUA CAIXA DE ENTRADA E SPAM.</span>
              </div>
            )}

            {/* REENVIO DE SENHA POR E-MAIL */}
            <div className="pt-1 space-y-2">
              <Button
                type="button"
                variant="outline"
                disabled={sendingResetEmail}
                onClick={handleRecoverViaEmail}
                className="w-full h-10 rounded-xl border-[#D6E3EE] bg-white text-xs font-bold uppercase text-[#2070A0] hover:bg-[#E5EFF6] flex items-center justify-center gap-2 shadow-2xs"
              >
                <Mail className="h-4 w-4 text-[#2070A0]" />
                <span>{sendingResetEmail ? 'ENVIANDO...' : 'ENVIAR REDEFINIÇÃO POR E-MAIL'}</span>
              </Button>

              <div className="pt-2 border-t border-[#F5C2BC]/50 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleManualResetAttempts}
                  className="inline-flex items-center gap-1 text-[11px] text-[#5A6D80] hover:text-[#1B2A38] underline uppercase font-bold"
                >
                  <RotateCcw className="h-3 w-3 shrink-0" />
                  LEMBREI MINHA SENHA, TENTAR DE NOVO
                </button>
                <Link
                  to="/forgot-password"
                  className="text-[11px] font-bold text-[#2070A0] hover:underline uppercase"
                >
                  PÁGINA DE RECUPERAÇÃO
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
              <Label htmlFor="name" className="text-xs font-semibold text-[#1B2A38]">
                Nome completo
              </Label>
              <Input
                id="name"
                type="text"
                placeholder="Ex.: João da Silva"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 rounded-xl border-[#D6E3EE] focus-visible:ring-[#2070A0]/40 focus-visible:border-[#2070A0]"
              />
              {errors.name && (
                <p className="text-[11px] text-[#C76A5A] font-medium">{errors.name}</p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="email" className="text-xs font-semibold text-[#1B2A38]">
                E-mail do Colaborador
              </Label>
              {attemptsState.attempts > 0 && !attemptsState.isLocked && (
                <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  {attemptsState.attempts} de {MAX_ALLOWED_ATTEMPTS} erros
                </span>
              )}
            </div>
            <Input
              ref={emailFieldRef}
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              data-allow-lowercase="true"
              placeholder="colaborador@mrtbusmar.com.br"
              value={email}
              readOnly={!fieldsUnlocked}
              aria-readonly={!fieldsUnlocked}
              onFocus={unlockFields}
              onMouseDown={unlockFields}
              onKeyDown={unlockFields}
              onChange={(e) => {
                unlockFields()
                setEmail(e.target.value)
              }}
              className="h-11 rounded-xl border-[#D6E3EE] normal-case focus-visible:ring-[#2070A0]/40 focus-visible:border-[#2070A0]"
            />
            {errors.email && (
              <p className="text-[11px] text-[#C76A5A] font-medium">{errors.email}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-xs font-semibold text-[#1B2A38]">
                Senha
              </Label>
              {mode === 'login' && (
                <Link
                  to="/forgot-password"
                  className="text-xs font-bold text-[#2070A0] hover:text-[#1B5E86] hover:underline uppercase"
                >
                  ESQUECI MINHA SENHA
                </Link>
              )}
            </div>
            <div className="relative">
              <Input
                ref={passwordFieldRef}
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                autoCapitalize="none"
                spellCheck={false}
                data-allow-lowercase="true"
                placeholder="••••••••"
                value={password}
                disabled={attemptsState.isLocked && mode === 'login'}
                readOnly={!fieldsUnlocked}
                aria-readonly={!fieldsUnlocked}
                onFocus={unlockFields}
                onMouseDown={unlockFields}
                onKeyDown={unlockFields}
                onChange={(e) => {
                  unlockFields()
                  setPassword(e.target.value)
                }}
                className={`h-11 rounded-xl border-[#D6E3EE] pr-10 normal-case focus-visible:ring-[#2070A0]/40 focus-visible:border-[#2070A0] ${
                  attemptsState.isLocked && mode === 'login'
                    ? 'bg-neutral-100 opacity-60 cursor-not-allowed'
                    : ''
                }`}
              />
              <button
                type="button"
                disabled={attemptsState.isLocked && mode === 'login'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A6D80] hover:text-[#1B2A38] disabled:opacity-40"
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
                : 'bg-[#2070A0] hover:bg-[#1B5E86] text-white shadow-[0_4px_14px_rgba(32,112,160,0.3)]'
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
        <div className="mt-6 pt-4 border-t border-[#D6E3EE] text-center">
          {mode === 'login' ? (
            <p className="text-xs text-[#5A6D80]">
              Não possui acesso?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup')
                  setErrors({})
                }}
                className="font-semibold text-[#2070A0] hover:text-[#1B5E86] hover:underline"
              >
                Cadastre-se
              </button>
            </p>
          ) : (
            <p className="text-xs text-[#5A6D80]">
              Já tem uma conta?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setErrors({})
                }}
                className="font-semibold text-[#2070A0] hover:text-[#1B5E86] hover:underline"
              >
                Entrar com e-mail
              </button>
            </p>
          )}

          {/* Atalho para Terminal de PONTO DA PRODUÇÃO (Computador compartilhado) */}
          <div className="mt-4 pt-3 border-t border-[#E5EFF6]">
            <Link
              to="/ponto"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2070A0] text-white hover:bg-[#1B5E86] text-xs font-bold uppercase transition-all shadow-xs"
            >
              <Clock className="h-4 w-4" />
              <span>TERMINAL DE PONTO DA PRODUÇÃO (PIN)</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
