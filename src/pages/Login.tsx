import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Eye, EyeOff, ShieldCheck, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'

export default function Login() {
  const { signIn, signUp } = useAuth()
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

  const validate = () => {
    const errs: typeof errors = {}
    if (!email) {
      errs.email = 'E-mail é obrigatório'
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      errs.email = 'E-mail inválido'
    }

    if (!password) {
      errs.password = 'Senha é obrigatória'
    } else if (password.length < 8) {
      errs.password = 'A senha deve ter no mínimo 8 caracteres'
    }

    if (mode === 'signup' && !name.trim()) {
      errs.name = 'Nome completo é obrigatório'
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    setErrors({})

    if (mode === 'login') {
      const { error } = await signIn(email.trim(), password)
      setLoading(false)
      if (error) {
        setErrors({ general: 'E-mail ou senha incorretos' })
        toast({
          title: 'Falha no login',
          description: 'E-mail ou senha incorretos. Verifique suas credenciais.',
          variant: 'destructive',
        })
      } else {
        toast({
          title: 'Bem-vindo(a)!',
          description: 'Acesso realizado com sucesso.',
        })
        const from = (location.state as any)?.from?.pathname || '/painel'
        navigate(from, { replace: true })
      }
    } else {
      const { error } = await signUp(email.trim(), password, name.trim())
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

  const fillDemoCredentials = () => {
    setEmail('marcostraca@icloud.com')
    setPassword('Skip@Pass')
    setMode('login')
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#E8F2E4] via-[#F4F8F2] to-[#D6E8CF]">
      <div className="w-full max-w-md bg-white rounded-[24px] shadow-[0_8px_30px_rgba(91,140,81,0.16)] border border-[#DCE8D6] p-8 sm:p-10 transition-all">
        {/* Logo Monograma & Nome */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="h-16 w-16 rounded-full bg-[#5B8C51] text-white flex items-center justify-center shadow-md mb-3 border-2 border-[#8FB887]">
            <span className="font-serif italic font-bold text-2xl tracking-tight">MB</span>
          </div>
          <h1 className="font-serif italic text-3xl font-bold text-[#22301E]">MRT Busmar</h1>
          <p className="text-xs font-semibold tracking-wider uppercase text-[#5B8C51] mt-1">
            Corte & Dobra de Chapas Metálicas
          </p>
          <div className="h-0.5 w-12 bg-[#8FB887] my-3 rounded-full opacity-60" />
          <p className="text-sm font-medium text-[#6E7A68]">
            {mode === 'login' ? 'Acesso de Colaboradores & Gestores' : 'Crie sua conta de acesso'}
          </p>
        </div>

        {/* Mensagem Institucional */}
        <div className="bg-[#F4F8F2] border border-[#DCE8D6] rounded-xl p-3 mb-6 text-center space-y-1">
          <p className="text-xs text-[#3F6B37] font-medium italic font-serif">
            "Precisão e qualidade em cada corte."
          </p>
          <p className="text-[11px] text-[#556350]">
            Entre com o seu <strong>e-mail corporativo</strong> e a{' '}
            <strong>senha cadastrada</strong> pelo administrador.
          </p>
        </div>

        {errors.general && (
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
            <Label htmlFor="email" className="text-xs font-semibold text-[#22301E]">
              E-mail do Colaborador
            </Label>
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
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] pr-10 focus-visible:ring-[#8FB887] focus-visible:border-[#5B8C51]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E7A68] hover:text-[#22301E]"
                aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-[11px] text-[#C76A5A] font-medium">{errors.password}</p>
            )}
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold transition-all shadow-[0_4px_14px_rgba(91,140,81,0.3)] mt-2"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Processando...
              </span>
            ) : mode === 'login' ? (
              <span className="flex items-center justify-center gap-2">
                Entrar no Sistema
                <ArrowRight className="h-4 w-4" />
              </span>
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
