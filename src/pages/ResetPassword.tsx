import { useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Lock, Eye, EyeOff } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const navigate = useNavigate()
  const { confirmPasswordReset } = useAuth()
  const { toast } = useToast()

  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token) {
      setError('Token de recuperação inválido ou expirado.')
      return
    }

    if (password.length < 6) {
      setError(
        'A SENHA DEVE CONTER NO MÍNIMO 6 DÍGITOS, PODENDO COMBINAR MAIÚSCULAS, MINÚSCULAS, NÚMEROS E CARACTERES ESPECIAIS.',
      )
      return
    }

    if (password !== passwordConfirm) {
      setError('AS SENHAS NÃO COINCIDEM.')
      return
    }

    setLoading(true)
    setError(null)
    const { error: resetErr } = await confirmPasswordReset(token, password)
    setLoading(false)

    if (resetErr) {
      setError(
        (resetErr.message || 'ERRO AO REDEFINIR SENHA. O LINK PODE TER EXPIRADO.').toUpperCase(),
      )
    } else {
      toast({
        title: 'SENHA REDEFINIDA COM SUCESSO!',
        description: 'SUA NOVA SENHA FOI SALVA. FAÇA LOGIN PARA CONTINUAR.',
      })
      navigate('/login')
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#E1EDF5] via-[#F2F7FA] to-[#D3E3F0]">
      <div className="w-full max-w-md bg-white rounded-[24px] shadow-[0_8px_30px_rgba(91,140,81,0.16)] border border-[#DCE8D6] p-8 sm:p-10">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="h-14 w-14 rounded-full bg-[#EDF4E9] text-[#5B8C51] flex items-center justify-center mb-3 border border-[#DCE8D6]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-serif italic text-2xl font-bold text-[#22301E] uppercase">
            NOVA SENHA
          </h1>
          <p className="text-xs text-[#6E7A68] mt-1 uppercase font-medium">
            DEFINA UMA NOVA SENHA PARA SUA CONTA
          </p>
        </div>

        {!token ? (
          <div className="space-y-4 text-center">
            <div className="rounded-xl bg-[#FDF2F0] border border-[#F5C2BC] p-3 text-xs text-[#C76A5A] uppercase font-bold">
              TOKEN DE REDEFINIÇÃO NÃO ENCONTRADO NA URL.
            </div>
            <Link to="/forgot-password">
              <Button className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-bold uppercase">
                SOLICITAR NOVO LINK
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl bg-[#FDF2F0] border border-[#F5C2BC] p-3 text-xs text-[#C76A5A] font-bold uppercase text-center">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs font-bold text-[#22301E] uppercase">
                NOVA SENHA (MÍNIMO 6 DÍGITOS)
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 rounded-xl border-[#DCE8D6] pr-10 normal-case focus-visible:ring-[#8FB887] focus-visible:border-[#5B8C51]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E7A68] hover:text-[#22301E]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-[10px] text-[#6E7A68] uppercase font-medium">
                A SENHA DEVE CONTER NO MÍNIMO 6 DÍGITOS, PODENDO COMBINAR MAIÚSCULAS, MINÚSCULAS,
                NÚMEROS E CARACTERES ESPECIAIS.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="passwordConfirm"
                className="text-xs font-bold text-[#22301E] uppercase"
              >
                CONFIRMAR NOVA SENHA
              </Label>
              <Input
                id="passwordConfirm"
                type="password"
                placeholder="••••••••"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] normal-case focus-visible:ring-[#8FB887] focus-visible:border-[#5B8C51]"
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-bold uppercase transition-all shadow-[0_4px_14px_rgba(91,140,81,0.3)]"
            >
              {loading ? 'SALVANDO...' : 'SALVAR NOVA SENHA'}
            </Button>
          </form>
        )}
      </div>
    </div>
  )
}
