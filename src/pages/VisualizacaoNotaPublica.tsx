import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { getNfPublicByToken, type NfPublicData } from '@/services/nfPublic'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import { setOgMetaTags } from '@/lib/ogMetaTags'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Loader2, FileText, CheckCircle2, Download, ExternalLink } from 'lucide-react'
import { buildNfFileUrl, type NfPublicData as NfPublicDataType } from '@/services/nfPublic'

/**
 * 0.0.950 — Etapa 3: página pública da Nota Fiscal pelo link /nota/<token>.
 * Espelha VisualizacaoOSPublica (sem auth, identidade azul #2070A0).
 * O cliente confirma o recebimento informando o nome; a confirmação grava
 * nf_confirmed_at/nf_confirmed_by no lançamento (hook nf_confirm.pb.js) e
 * acende o ✔️ verde ao lado da NF no financeiro e na OS.
 */

const AZUL = '#2070A0'

function formatCurrency(v?: number): string {
  return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDateBR(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return String(iso)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function formatDateTimeBR(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return String(iso)
  return (
    d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
    ' ' +
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  )
}

export default function VisualizacaoNotaPublica() {
  const { token } = useParams<{ token: string }>()
  const [entry, setEntry] = useState<NfPublicData | null>(null)
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [logoFailed, setLogoFailed] = useState(false)

  // Confirmação
  const [confirmerName, setConfirmerName] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [confirmError, setConfirmError] = useState('')

  useEffect(() => {
    if (!token) {
      setLoading(false)
      setError('Link de nota fiscal inválido.')
      return
    }

    getCompanyProfile()
      .then((cp) => setCompanyProfile(cp))
      .catch(() => null)

    getNfPublicByToken(token)
      .then((data) => {
        setEntry(data)
        const numero = String(data.invoice_number || '').trim()
        document.title = numero
          ? `MRT BUSMAR - Nota Fiscal nº ${numero}`
          : 'MRT BUSMAR - Nota Fiscal'

        setOgMetaTags({
          title: numero ? `MRT BUSMAR - Nota Fiscal nº ${numero}` : 'MRT BUSMAR - Nota Fiscal',
          description: `Nota Fiscal${numero ? ' nº ' + numero : ''} — ${
            data.client_name || 'Cliente'
          } · MRT Busmar`,
          logoUrl: getCompanyLogoUrl(companyProfile) || undefined,
          fallbackImage: `${window.location.origin}/og-image.jpeg`,
        })
      })
      .catch((err) => {
        console.error('Erro ao carregar nota fiscal pública:', err)
        setError('Não foi possível localizar esta nota fiscal. O link pode estar incorreto.')
      })
      .finally(() => setLoading(false))

    return () => {
      document.title = 'MRT Busmar'
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const confirmed = Boolean(entry?.nf_confirmed_at)

  const handleConfirm = async () => {
    const name = confirmerName.trim()
    if (!name) {
      setConfirmError('Informe o nome de quem está confirmando o recebimento.')
      return
    }
    if (!token) return
    setConfirming(true)
    setConfirmError('')
    try {
      const res = await import('@/services/nfPublic').then((m) =>
        m.confirmNfReceiptPublic(token, name),
      )
      setEntry((prev) =>
        prev
          ? {
              ...prev,
              nf_confirmed_at: res.nf_confirmed_at || new Date().toISOString(),
              nf_confirmed_by: res.nf_confirmed_by || name,
            }
          : prev,
      )
    } catch (err: any) {
      const msg = String(err?.response?.message || err?.message || '')
      setConfirmError(msg || 'Não foi possível confirmar o recebimento. Tente novamente.')
    } finally {
      setConfirming(false)
    }
  }

  const companyLogoUrl = getCompanyLogoUrl(companyProfile)
  const validLogoUrl = !logoFailed && companyLogoUrl ? companyLogoUrl : null

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F2F7FA] flex flex-col items-center justify-center p-4">
        {validLogoUrl ? (
          <div className="p-1.5 bg-white rounded-xl mb-3 shadow-2xs">
            <img
              src={validLogoUrl}
              alt="MRT Busmar"
              onError={() => setLogoFailed(true)}
              className="h-12 w-auto object-contain bg-white"
            />
          </div>
        ) : (
          <div
            className="h-12 w-12 rounded-2xl text-white flex items-center justify-center font-serif italic font-bold text-lg mb-3 shadow-sm"
            style={{ backgroundColor: AZUL }}
          >
            MB
          </div>
        )}
        <Loader2 className="h-8 w-8 animate-spin mb-2" style={{ color: AZUL }} />
        <p className="text-sm font-semibold text-[#22301E]">Carregando Nota Fiscal...</p>
        <p className="text-xs text-[#6E7A68] mt-1">MRT Busmar · Solução em Corte e Dobra</p>
      </div>
    )
  }

  if (error || !entry) {
    return (
      <div className="min-h-screen bg-[#F2F7FA] flex flex-col items-center justify-center p-4">
        <div className="bg-white max-w-md w-full p-8 rounded-3xl border border-[#DCE8D6] shadow-[0_10px_35px_rgba(32,112,160,0.08)] text-center space-y-4">
          {validLogoUrl ? (
            <div className="p-1.5 bg-white rounded-xl inline-block mx-auto mb-2 shadow-2xs">
              <img
                src={validLogoUrl}
                alt="MRT Busmar"
                onError={() => setLogoFailed(true)}
                className="h-12 w-auto object-contain bg-white"
              />
            </div>
          ) : (
            <div
              className="h-12 w-12 rounded-2xl text-white flex items-center justify-center font-serif italic font-bold text-lg mx-auto mb-2 shadow-sm"
              style={{ backgroundColor: AZUL }}
            >
              MB
            </div>
          )}
          <div className="h-12 w-12 rounded-2xl bg-[#FDF0EE] text-[#C76A5A] flex items-center justify-center mx-auto border border-[#F6C6C0]">
            <FileText className="h-6 w-6" />
          </div>
          <h1 className="font-serif italic font-bold text-xl text-[#22301E]">
            Nota Fiscal Não Encontrada
          </h1>
          <p className="text-xs text-[#6E7A68] leading-relaxed">
            {error || 'Não encontramos nenhuma nota associada a este endereço.'}
          </p>
        </div>
      </div>
    )
  }

  const installmentLabel =
    entry.installment_number && entry.total_installments
      ? `Parcela ${entry.installment_number}/${entry.total_installments}`
      : ''

  return (
    <div className="min-h-dvh bg-[#F2F7FA] text-[#1B2A38] py-6 sm:py-10 px-3 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Cabeçalho com identidade */}
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            {validLogoUrl ? (
              <div className="p-1 bg-white rounded-xl shadow-2xs flex items-center justify-center">
                <img
                  src={validLogoUrl}
                  alt={companyProfile?.legal_name || 'MRT Busmar'}
                  onError={() => setLogoFailed(true)}
                  className="h-10 w-auto max-w-[150px] object-contain bg-white"
                />
              </div>
            ) : (
              <div
                className="h-10 w-10 rounded-xl text-white flex items-center justify-center font-serif italic font-bold text-lg shadow-sm"
                style={{ backgroundColor: AZUL }}
              >
                MB
              </div>
            )}
            <div>
              <h1 className="font-bold text-sm text-[#22301E] leading-tight">
                {companyProfile?.legal_name || 'MRT Busmar'}
              </h1>
              <p className="text-[11px] font-medium leading-none" style={{ color: AZUL }}>
                Solução em Corte e Dobra RJ
              </p>
            </div>
          </div>
        </div>

        {/* Card da nota */}
        <div className="bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_10px_35px_rgba(32,112,160,0.08)] p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-1 pb-4 border-b border-[#EDF4E9]">
            <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: AZUL }}>
              NOTA FISCAL
            </p>
            <p className="font-serif italic font-bold text-3xl text-[#22301E]">
              {entry.invoice_number ? `Nº ${entry.invoice_number}` : 'Nº não informado'}
            </p>
            {entry.description && (
              <p className="text-xs text-[#6E7A68] max-w-md mx-auto leading-relaxed">
                {entry.description}
              </p>
            )}
          </div>

          {confirmed && (
            <div className="p-4 rounded-2xl bg-[#EAF7E7] border border-[#C9E5C2] text-center space-y-1">
              <div className="flex items-center justify-center gap-2 text-[#2E7D32]">
                <CheckCircle2 className="h-5 w-5" />
                <span className="font-bold text-sm uppercase tracking-wide">
                  RECEBIMENTO CONFIRMADO
                </span>
              </div>
              <p className="text-xs text-[#4A5745]">
                Confirmado por <strong>{entry.nf_confirmed_by || '—'}</strong> em{' '}
                {formatDateTimeBR(entry.nf_confirmed_at)}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#EDF4E9]">
              <p className="text-[10px] font-bold uppercase text-[#6E7A68] tracking-wide">
                Cliente
              </p>
              <p className="font-semibold text-[#22301E] mt-0.5">{entry.client_name || '—'}</p>
            </div>
            <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#EDF4E9]">
              <p className="text-[10px] font-bold uppercase text-[#6E7A68] tracking-wide">Valor</p>
              <p className="font-semibold text-[#22301E] mt-0.5">{formatCurrency(entry.amount)}</p>
            </div>
            <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#EDF4E9]">
              <p className="text-[10px] font-bold uppercase text-[#6E7A68] tracking-wide">
                Ordem de Serviço
              </p>
              {/* [0.0.1362] order_number já pode vir com o prefixo "OS nº" gravado no
                  lançamento — remove antes de montar o rótulo para não sair "OS nº OS nº". */}
              <p className="font-semibold text-[#22301E] mt-0.5">
                {entry.order_number
                  ? `OS nº ${String(entry.order_number).replace(/^OS\s*n[º°]?\s*/i, '')}`
                  : '—'}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#EDF4E9]">
              <p className="text-[10px] font-bold uppercase text-[#6E7A68] tracking-wide">
                Vencimento
              </p>
              <p className="font-semibold text-[#22301E] mt-0.5">
                {formatDateBR(entry.due_date)}
                {installmentLabel && (
                  <span className="text-[11px] text-[#6E7A68] font-medium">
                    {' '}
                    · {installmentLabel}
                  </span>
                )}
              </p>
            </div>
          </div>

          {entry.payment_method && (
            <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#EDF4E9] text-sm">
              <p className="text-[10px] font-bold uppercase text-[#6E7A68] tracking-wide">
                Forma de Pagamento
              </p>
              <p className="font-semibold text-[#22301E] mt-0.5">{entry.payment_method}</p>
            </div>
          )}

          {/* [0.0.1363] Arquivos da nota (PDF/XML) — ABRIR inline / BAIXAR attachment,
              servidos pelo hook público nf-file com o mesmo token do link /nota/. */}
          {Array.isArray((entry as NfPublicDataType).attachments) &&
            (entry as NfPublicDataType).attachments!.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10px] font-bold uppercase text-[#6E7A68] tracking-wide">
                  ARQUIVOS DA NOTA
                </p>
                {(entry as NfPublicDataType).attachments!.map((f) => {
                  const name = String(f || '')
                  if (!name) return null
                  const fileUrl = buildNfFileUrl(token || '', name)
                  const downloadUrl = buildNfFileUrl(token || '', name, true)
                  return (
                    <div
                      key={name}
                      className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-[#F8FAF7] border border-[#EDF4E9]"
                    >
                      <FileText className="h-4 w-4 shrink-0" style={{ color: AZUL }} />
                      <span className="text-xs font-semibold text-[#22301E] break-all flex-1 min-w-[8rem]">
                        {name}
                      </span>
                      <a
                        href={fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border text-[11px] font-bold uppercase hover:bg-white transition-colors"
                        style={{ color: AZUL, borderColor: AZUL + '55' }}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        ABRIR
                      </a>
                      <a
                        href={downloadUrl}
                        className="inline-flex items-center gap-1 h-8 px-3 rounded-lg text-[11px] font-bold uppercase text-white hover:opacity-90 transition-opacity"
                        style={{ backgroundColor: AZUL }}
                      >
                        <Download className="h-3.5 w-3.5" />
                        BAIXAR
                      </a>
                    </div>
                  )
                })}
              </div>
            )}

          {/* Confirmação de recebimento */}
          {confirmed ? (
            <p className="text-center text-xs text-[#6E7A68] pt-1">
              Recebimento já registrado. Obrigado!
            </p>
          ) : (
            <div className="pt-2 space-y-3">
              <div className="space-y-1.5">
                <Label
                  htmlFor="nf-confirmer-name"
                  className="text-xs font-bold uppercase text-[#22301E]"
                >
                  SEU NOME PARA CONFIRMAR O RECEBIMENTO
                </Label>
                <Input
                  id="nf-confirmer-name"
                  value={confirmerName}
                  onChange={(e) => {
                    setConfirmerName(e.target.value)
                    if (confirmError) setConfirmError('')
                  }}
                  placeholder="Ex.: João da Silva"
                  autoComplete="name"
                  className="h-10 rounded-xl border-[#DCE8D6] focus-visible:ring-[#2070A0]/40"
                />
                {confirmError && (
                  <p className="text-[11px] text-[#C62828] font-semibold">{confirmError}</p>
                )}
              </div>
              <Button
                type="button"
                onClick={handleConfirm}
                disabled={confirming || !confirmerName.trim()}
                className="w-full h-11 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-bold uppercase tracking-wide disabled:opacity-50"
              >
                {confirming ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    CONFIRMANDO...
                  </>
                ) : (
                  'CONFIRMAR RECEBIMENTO DA NOTA'
                )}
              </Button>
            </div>
          )}
        </div>

        <p className="text-center text-[11px] text-[#6E7A68] pb-4">
          MRT Busmar · Solução em Corte e Dobra — documento informativo
        </p>
      </div>
    </div>
  )
}
