import { useEffect } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'

/**
 * Rotas públicas CURTAS de redirecionamento (0.0.733).
 *
 * O WhatsApp exibe URLs em texto puro — links longos com query string ficam
 * ilegíveis na conversa. Estas rotas encurtam as opções de confirmação:
 *   /a/<token> → /p/<token>?acao=aprovar&canal=whatsapp
 *   /r/<token> → /p/<token>?acao=rejeitar&canal=whatsapp
 *
 * O destino e o comportamento de aprovar/rejeitar continuam EXATAMENTE os
 * mesmos da página pública /p/<token> (VisualizacaoPropostaPublica), que lê
 * os parâmetros `acao` e `canal` — nada muda na lógica de resposta.
 */
export function ShortLinkRedirect({ action }: { action: 'aprovar' | 'rejeitar' }) {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    if (!token) return
    const canal = searchParams.get('canal') || 'whatsapp'
    navigate(`/p/${token}?acao=${action}&canal=${encodeURIComponent(canal)}`, {
      replace: true,
    })
  }, [token, action, navigate, searchParams])

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <p className="text-center text-sm text-slate-600">
          Link inválido. Verifique o endereço e tente novamente.
        </p>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <p className="text-center text-sm text-slate-600">Abrindo sua proposta...</p>
    </div>
  )
}

export default ShortLinkRedirect
