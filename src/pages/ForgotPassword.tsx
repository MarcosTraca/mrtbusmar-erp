import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react'

export default function ForgotPassword() {
  const { requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) {
      setError('Por favor, digite seu e-mail.')
      return
    }

    setLoading(true)
    setError(null)
    const { error: resetErr } = await requestPasswordReset(email.trim())
    setLoading(false)

    if (resetErr) {
      setError(
        'Não foi possível enviar o e-mail de redefinição. Verifique o endereço e tente novamente.',
      )
    } else {
      setSubmitted(true)
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#E8F2E4] via-[#F4F8F2] to-[#D6E8CF]">
      <div className="w-full max-w-md bg-white rounded-[24px] shadow-[0_8px_30px_rgba(91,140,81,0.16)] border border-[#DCE8D6] p-8 sm:p-10">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="h-14 w-14 rounded-full bg-[#EDF4E9] text-[#5B8C51] flex items-center justify-center mb-3 border border-[#DCE8D6]">
            <Mail className="h-6 w-6" />
          </div>
          <h1 className="font-serif italic text-2xl font-bold text-[#22301E]">
            Recuperação de Senha
          </h1>
          <p className="text-xs text-[#6E7A68] mt-1 max-w-xs">
            Digite seu e-mail cadastrado para receber instruções de redefinição.
          </p>
        </div>

        {submitted ? (
          <div className="space-y-4 text-center">
            <div className="bg-[#EDF4E9] border border-[#8FB887] rounded-2xl p-4 flex flex-col items-center text-center gap-2">
              <CheckCircle2 className="h-8 w-8 text-[#5B8C51]" />
              <p className="text-xs font-semibold text-[#22301E]">E-mail enviado!</p>
              <p className="text-xs text-[#6E7A68]">
                Se o e-mail <strong>{email}</strong> estiver cadastrado, você receberá um link
                seguro para redefinir sua senha.
              </p>
            </div>
            <Link to="/login">
              <Button className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold mt-2">
                Voltar ao Login
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl bg-[#FDF2F0] border border-[#F5C2BC] p-3 text-xs text-[#C76A5A] font-medium text-center">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold text-[#22301E]">
                E-mail da sua conta
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="seu.email@empresa.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] focus-visible:ring-[#8FB887] focus-visible:border-[#5B8C51]"
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold transition-all shadow-[0_4px_14px_rgba(91,140,81,0.3)]"
            >
              {loading ? 'Enviando...' : 'Enviar Link de Redefinição'}
            </Button>

            <div className="text-center pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E7A68] hover:text-[#22301E]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar para o Login
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
