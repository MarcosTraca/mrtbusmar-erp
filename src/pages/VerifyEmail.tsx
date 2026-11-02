import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { CheckCircle2, XCircle, MailCheck } from 'lucide-react'

export default function VerifyEmail() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const { confirmVerification } = useAuth()

  const [loading, setLoading] = useState(true)
  const [success, setSuccess] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!token) {
      setLoading(false)
      setErrorMsg('Token de verificação ausente na URL.')
      return
    }

    let isMounted = true
    confirmVerification(token).then(({ error }) => {
      if (!isMounted) return
      setLoading(false)
      if (error) {
        setErrorMsg('O token de verificação expirou ou é inválido.')
      } else {
        setSuccess(true)
      }
    })

    return () => {
      isMounted = false
    }
  }, [token, confirmVerification])

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#E1EDF5] via-[#F2F7FA] to-[#D3E3F0]">
      <div className="w-full max-w-md bg-white rounded-[24px] shadow-[0_8px_30px_rgba(91,140,81,0.16)] border border-[#DCE8D6] p-8 sm:p-10 text-center">
        <div className="h-16 w-16 mx-auto rounded-full bg-[#EDF4E9] text-[#5B8C51] flex items-center justify-center mb-4 border border-[#DCE8D6]">
          <MailCheck className="h-8 w-8" />
        </div>

        <h1 className="font-serif italic text-2xl font-bold text-[#22301E] mb-2">
          Verificação de E-mail
        </h1>

        {loading ? (
          <div className="py-8 flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent" />
            <p className="text-xs text-[#6E7A68]">Validando seu e-mail junto ao servidor...</p>
          </div>
        ) : success ? (
          <div className="space-y-4">
            <div className="bg-[#EDF4E9] border border-[#8FB887] rounded-2xl p-4 flex flex-col items-center gap-2">
              <CheckCircle2 className="h-8 w-8 text-[#5B8C51]" />
              <p className="text-sm font-semibold text-[#22301E]">E-mail verificado com sucesso!</p>
              <p className="text-xs text-[#6E7A68]">
                Sua conta na MRT Busmar agora está confirmada.
              </p>
            </div>
            <Link to="/painel">
              <Button className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold">
                Ir para o Painel
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-[#FDF2F0] border border-[#F5C2BC] rounded-2xl p-4 flex flex-col items-center gap-2">
              <XCircle className="h-8 w-8 text-[#C76A5A]" />
              <p className="text-sm font-semibold text-[#C76A5A]">Falha na verificação</p>
              <p className="text-xs text-[#6E7A68]">{errorMsg}</p>
            </div>
            <Link to="/login">
              <Button className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold">
                Ir para o Login
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
