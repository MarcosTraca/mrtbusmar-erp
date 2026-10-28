import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowLeft, CheckCircle2, Mail, KeyRound } from 'lucide-react'
import { findCollaboratorByEmail, normalizeEmail } from '@/services/authAttempts'

export default function ForgotPassword() {
  const { requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [submittedEmail, setSubmittedEmail] = useState(false)
  const [loadingEmail, setLoadingEmail] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [collabName, setCollabName] = useState<string | null>(null)

  useEffect(() => {
    const clean = normalizeEmail(email)
    if (clean && clean.includes('@')) {
      findCollaboratorByEmail(clean).then((res) => {
        if (res) {
          setCollabName(res.name || null)
        } else {
          setCollabName(null)
        }
      })
    } else {
      setCollabName(null)
    }
  }, [email])

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanEmail = normalizeEmail(email)
    if (!cleanEmail) {
      setError('POR FAVOR, DIGITE SEU E-MAIL DE ACESSO.')
      return
    }

    setLoadingEmail(true)
    setError(null)
    const { error: resetErr } = await requestPasswordReset(cleanEmail)
    setLoadingEmail(false)

    if (resetErr) {
      setError(
        'NÃO FOI POSSÍVEL ENVIAR O E-MAIL DE REDEFINIÇÃO. VERIFIQUE SE O E-MAIL ESTÁ CORRETO OU CONTATE O SUPORTE.',
      )
    } else {
      setSubmittedEmail(true)
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#E8F2E4] via-[#F4F8F2] to-[#D6E8CF]">
      <div className="w-full max-w-md bg-white rounded-[24px] shadow-[0_8px_30px_rgba(91,140,81,0.16)] border border-[#DCE8D6] p-8 sm:p-10">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="h-14 w-14 rounded-full bg-[#EDF4E9] text-[#5B8C51] flex items-center justify-center mb-3 border border-[#DCE8D6]">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="font-serif italic text-2xl font-bold text-[#22301E] uppercase">
            RECUPERAÇÃO DE SENHA
          </h1>
          <p className="text-xs text-[#6E7A68] mt-1 max-w-xs uppercase font-medium">
            INFORME SEU E-MAIL CADASTRADO PARA RECEBER O LINK DE REDEFINIÇÃO DE SENHA.
          </p>
        </div>

        {submittedEmail ? (
          <div className="space-y-4 text-center">
            <div className="bg-[#EDF4E9] border border-[#8FB887] rounded-2xl p-4 flex flex-col items-center text-center gap-2">
              <CheckCircle2 className="h-8 w-8 text-[#5B8C51]" />
              <p className="text-xs font-bold text-[#22301E] uppercase">INSTRUÇÕES ENVIADAS</p>
              <p className="text-xs text-[#3F6B37] font-semibold uppercase leading-relaxed">
                SE O E-MAIL ESTIVER CADASTRADO, VOCÊ RECEBERÁ AS INSTRUÇÕES DE REDEFINIÇÃO.
              </p>
            </div>

            <Link to="/login">
              <Button className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-bold uppercase mt-2">
                VOLTAR AO LOGIN
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmitEmail} className="space-y-4">
            {error && (
              <div className="rounded-xl bg-[#FDF2F0] border border-[#F5C2BC] p-3 text-xs text-[#C76A5A] font-bold uppercase text-center">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-bold text-[#22301E] uppercase">
                E-MAIL DA SUA CONTA
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                data-allow-lowercase="true"
                placeholder="SEU.EMAIL@MRTBUSMAR.COM.BR"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (error) setError(null)
                }}
                className="h-11 rounded-xl border-[#DCE8D6] normal-case focus-visible:ring-[#8FB887] focus-visible:border-[#5B8C51]"
              />
              {collabName && (
                <p className="text-[11px] text-[#5B8C51] font-bold uppercase">
                  COLABORADOR IDENTIFICADO: <strong>{collabName.toUpperCase()}</strong>
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={loadingEmail}
              className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-bold uppercase transition-all shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center justify-center gap-2"
            >
              <Mail className="h-4 w-4" />
              <span>{loadingEmail ? 'ENVIANDO...' : 'ENVIAR LINK DE REDEFINIÇÃO POR E-MAIL'}</span>
            </Button>

            <div className="text-center pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6E7A68] hover:text-[#22301E] uppercase"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                VOLTAR PARA O LOGIN
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
