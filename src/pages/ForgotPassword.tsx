import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowLeft, CheckCircle2, Mail, MessageSquare, ExternalLink, KeyRound } from 'lucide-react'
import {
  buildPasswordResetWhatsAppUrl,
  findCollaboratorByEmail,
  normalizeEmail,
} from '@/services/authAttempts'
import { useToast } from '@/hooks/use-toast'

export default function ForgotPassword() {
  const { requestPasswordReset } = useAuth()
  const { toast } = useToast()
  const [email, setEmail] = useState('')
  const [submittedEmail, setSubmittedEmail] = useState(false)
  const [loadingEmail, setLoadingEmail] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [collabPhone, setCollabPhone] = useState<string | null>(null)
  const [collabName, setCollabName] = useState<string | null>(null)

  useEffect(() => {
    const clean = normalizeEmail(email)
    if (clean && clean.includes('@')) {
      findCollaboratorByEmail(clean).then((res) => {
        if (res) {
          setCollabPhone(res.whatsapp || res.phone || null)
          setCollabName(res.name || null)
        } else {
          setCollabPhone(null)
          setCollabName(null)
        }
      })
    } else {
      setCollabPhone(null)
      setCollabName(null)
    }
  }, [email])

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanEmail = normalizeEmail(email)
    if (!cleanEmail) {
      setError('Por favor, digite seu e-mail de acesso.')
      return
    }

    setLoadingEmail(true)
    setError(null)
    const { error: resetErr } = await requestPasswordReset(cleanEmail)
    setLoadingEmail(false)

    if (resetErr) {
      setError(
        'NÃO FOI POSSÍVEL ENVIAR O E-MAIL DE REDEFINIÇÃO. CASO O SERVIÇO DE E-MAIL ESTEJA INDISPONÍVEL, UTILIZE A OPÇÃO POR WHATSAPP ABAIXO.',
      )
    } else {
      setSubmittedEmail(true)
    }
  }

  const handleOpenWhatsApp = () => {
    const cleanEmail = normalizeEmail(email)
    if (!cleanEmail) {
      setError('Por favor, digite seu e-mail antes de abrir o WhatsApp.')
      return
    }

    const { url, phoneFormatted } = buildPasswordResetWhatsAppUrl({
      phoneOrWa: collabPhone || undefined,
      name: collabName || undefined,
      email: cleanEmail,
      source: 'forgot_password',
    })

    if (!collabPhone) {
      toast({
        title: 'WhatsApp do suporte',
        description:
          'Seu número cadastrado não foi encontrado. O WhatsApp abrirá para você enviar ao suporte ou administrador.',
      })
    } else {
      toast({
        title: 'Abrindo WhatsApp...',
        description: `Contato para ${phoneFormatted}.`,
      })
    }

    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#E8F2E4] via-[#F4F8F2] to-[#D6E8CF]">
      <div className="w-full max-w-md bg-white rounded-[24px] shadow-[0_8px_30px_rgba(91,140,81,0.16)] border border-[#DCE8D6] p-8 sm:p-10">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="h-14 w-14 rounded-full bg-[#EDF4E9] text-[#5B8C51] flex items-center justify-center mb-3 border border-[#DCE8D6]">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="font-serif italic text-2xl font-bold text-[#22301E]">
            Recuperação de Senha
          </h1>
          <p className="text-xs text-[#6E7A68] mt-1 max-w-xs">
            Informe seu e-mail cadastrado e escolha o canal desejado para redefinir ou solicitar
            suporte.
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

            {/* Alternativa de envio por WhatsApp mesmo após o e-mail */}
            <div className="pt-2 border-t border-[#EDF4E9] space-y-2">
              <p className="text-[11px] text-[#6E7A68]">
                Não recebeu o e-mail ou precisa de liberação imediata?
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={handleOpenWhatsApp}
                className="w-full h-10 rounded-xl border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-900 flex items-center justify-center gap-2"
              >
                <MessageSquare className="h-4 w-4 text-emerald-600" />
                <span>Solicitar Suporte por WhatsApp</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </Button>
            </div>

            <Link to="/login">
              <Button className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold mt-2">
                Voltar ao Login
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <div className="rounded-xl bg-[#FDF2F0] border border-[#F5C2BC] p-3 text-xs text-[#C76A5A] font-medium text-center">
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

            {/* Escolha do Canal de Redefinição */}
            <div className="space-y-2 pt-2">
              <Label className="text-xs font-semibold text-[#22301E] block">
                Escolha o canal de reenvio / suporte:
              </Label>

              <div className="grid grid-cols-1 gap-2">
                {/* Opção 1: Enviar por E-mail */}
                <Button
                  type="button"
                  disabled={loadingEmail}
                  onClick={handleSubmitEmail}
                  className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold transition-all shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center justify-center gap-2"
                >
                  <Mail className="h-4 w-4" />
                  <span>{loadingEmail ? 'Enviando...' : 'Enviar por E-mail'}</span>
                </Button>

                {/* Opção 2: Enviar por WhatsApp */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleOpenWhatsApp}
                  className="w-full h-11 rounded-xl border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-900 transition-all flex items-center justify-center gap-2"
                >
                  <MessageSquare className="h-4 w-4 text-emerald-600" />
                  <span>Enviar por WhatsApp</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-60" />
                </Button>
              </div>

              {collabPhone ? (
                <p className="text-[10px] text-[#6E7A68] text-center">
                  Número de WhatsApp cadastrado: <span className="font-mono">{collabPhone}</span>
                </p>
              ) : (
                <p className="text-[10px] text-[#6E7A68] text-center">
                  O link abrirá o WhatsApp com mensagem pronta para envio ao suporte/gestor.
                </p>
              )}
            </div>

            {/* Aviso direcionado ao colaborador quando não tiver acesso ao e-mail */}
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900">
              <p className="text-[10.5px] font-bold uppercase leading-relaxed text-center">
                SE NÃO TIVER ACESSO AO E-MAIL, SOLICITE AO ADMINISTRADOR O LINK DE REDEFINIÇÃO POR
                WHATSAPP — O ADMINISTRADOR GERA O LINK EM CREDENCIAIS COLABORADORES &gt; REDEFINIR
                POR LINK &gt; ABRIR NO WHATSAPP.
              </p>
            </div>

            <div className="text-center pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E7A68] hover:text-[#22301E]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar para o Login
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
