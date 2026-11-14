import { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Printer, CheckCircle2, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import {
  formatCurrencyBRL,
  formatDate2Digits,
  formatZeroPad,
  numberToWordsBRL,
} from '@/lib/formatters'
import type { FinanceEntryModel } from '@/services/finance'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'

export interface ReciboPagamentoModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  entry: FinanceEntryModel | null
  relatedEntries?: FinanceEntryModel[]
  paymentMethodName?: string
}

export function ReciboPagamentoModal({
  open,
  onOpenChange,
  entry,
  relatedEntries = [],
  paymentMethodName = '',
}: ReciboPagamentoModalProps) {
  // Perfil da empresa carregado dinamicamente da coleção company_profile
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(true)
  const [logoFailed, setLogoFailed] = useState<boolean>(false)

  useEffect(() => {
    let active = true
    setIsLoadingProfile(true)
    getCompanyProfile()
      .then((cp) => {
        if (active) {
          setCompanyProfile(cp)
          setIsLoadingProfile(false)
        }
      })
      .catch((err) => {
        console.error('Erro ao buscar perfil da empresa para recibo:', err)
        if (active) {
          setCompanyProfile(null)
          setIsLoadingProfile(false)
        }
      })
    return () => {
      active = false
    }
  }, [])

  // Modalidade de recibo: 'integral' | 'parcela'
  const [modalidade, setModalidade] = useState<'integral' | 'parcela'>('integral')
  // ID do lançamento da parcela selecionada (quando modalidade === 'parcela')
  const [selectedEntryId, setSelectedEntryId] = useState<string>('')

  // Lista de parcelas ordenada
  const installmentsList = useMemo(() => {
    if (!entry) return []
    if (relatedEntries.length > 0) {
      const copy = [...relatedEntries]
      copy.sort((a, b) => (a.installment_number || 1) - (b.installment_number || 1))
      return copy
    }
    return [entry]
  }, [entry, relatedEntries])

  // Parcela ativa para impressão
  const activeInstallment = useMemo(() => {
    if (modalidade === 'integral') {
      return entry
    }
    if (selectedEntryId) {
      const found = installmentsList.find((it) => it.id === selectedEntryId)
      if (found) return found
    }
    return entry
  }, [modalidade, selectedEntryId, entry, installmentsList])

  // Valor total integral (soma das parcelas irmãs se houver, ou valor do lançamento)
  const totalIntegral = useMemo(() => {
    if (!entry) return 0
    if (installmentsList.length > 1) {
      return installmentsList.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0)
    }
    return Number(entry.amount) || 0
  }, [entry, installmentsList])

  // Referência e número de OS brutos
  const referenciaOS =
    activeInstallment?.order_number ||
    entry?.order_number ||
    (entry?.expand?.service_order as any)?.number ||
    ''

  const osRawNumber =
    referenciaOS ||
    activeInstallment?.order_number ||
    entry?.order_number ||
    (entry?.expand?.service_order as any)?.number ||
    ''

  const numeroReciboFormatado = useMemo(() => {
    if (!entry) return ''
    if (!osRawNumber) {
      return `REC-${formatZeroPad(entry.id.slice(-6).toUpperCase(), 6)}`
    }
    const cleanOs = String(osRawNumber)
      .replace(/^OS\s*(?:n[ºo°]?\s*)?/i, '')
      .trim()
    const slashIdx = cleanOs.indexOf('/')
    let seq = cleanOs
    let year = '2026'
    if (slashIdx !== -1) {
      seq = cleanOs.slice(0, slashIdx).trim()
      const yPart = cleanOs.slice(slashIdx + 1).trim()
      if (yPart.length === 2) year = `20${yPart}`
      else if (yPart.length === 4) year = yPart
    }
    return `REC. OS nº ${seq}/${year}`
  }, [osRawNumber, entry])

  // Descrição do recibo limpa: "Recebimento OS nº X/26 · Ref. PS nº Y/26" (sem OS duplicada nem "· OS: ...")
  const descricaoReciboLimpa = useMemo(() => {
    if (!entry) return ''
    const rawDesc = entry.description || ''
    // Extrai número da proposta (ex.: "Ref. PS nº 5/26" ou "Ref. 5/26" ou "Ref. Proposta 5")
    let psBadge = ''
    const matchPs =
      rawDesc.match(/Ref\.\s*(PS\s*n[ºo°]?\s*[0-9]+(?:\/[0-9]+)?|[0-9]+(?:\/[0-9]+)?)/i) ||
      (entry.notes || '').match(/Proposta\s*([0-9]+(?:\/[0-9]+)?)/i)

    if (matchPs && matchPs[1]) {
      const rawPs = matchPs[1].replace(/^PS\s*n[ºo°]?\s*/i, '').trim()
      const parts = rawPs.split('/')
      const psSeq = parts[0]
      const psYear = parts[1] ? (parts[1].length === 4 ? parts[1].slice(-2) : parts[1]) : '26'
      psBadge = `PS nº ${psSeq}/${psYear}`
    }

    if (osRawNumber) {
      const cleanOs = String(osRawNumber)
        .replace(/^OS\s*(?:n[ºo°]?\s*)?/i, '')
        .trim()
      const parts = cleanOs.split('/')
      const osSeq = parts[0]
      const osYear = parts[1] ? (parts[1].length === 4 ? parts[1].slice(-2) : parts[1]) : '26'
      const osBadge = `OS nº ${osSeq}/${osYear}`

      if (psBadge) {
        return `Recebimento ${osBadge} · Ref. ${psBadge}`
      }
      return `Recebimento ${osBadge}`
    }

    // Se não tiver OS identificada, limpa duplicações comuns de "OS OS nº"
    return rawDesc
      .replace(/OS\s+OS\s+n[ºo°]?/gi, 'OS nº')
      .replace(/Recebimento\s+OS\s+OS\s+n[ºo°]?/gi, 'Recebimento OS nº')
  }, [entry, osRawNumber])

  if (!entry) return null

  // Identificação do favorecido / cliente / pagador
  const isReceivable = entry.type === 'receivable'
  const clientObj = entry.expand?.client
  const supplierObj = entry.expand?.supplier

  const partyName = isReceivable
    ? (clientObj?.name || clientObj?.trade_name || 'CLIENTE NÃO INFORMADO').toUpperCase()
    : (
        supplierObj?.name ||
        supplierObj?.trade_name ||
        entry.provider_name ||
        'FORNECEDOR'
      ).toUpperCase()

  const partyDocument = isReceivable
    ? clientObj?.cnpj || clientObj?.cpf || ''
    : supplierObj?.cnpj || (supplierObj as any)?.cpf || ''

  const partyAddress = isReceivable
    ? [
        clientObj?.address,
        clientObj?.number,
        clientObj?.neighborhood,
        clientObj?.city,
        clientObj?.state,
      ]
        .filter(Boolean)
        .join(', ')
    : [supplierObj?.address, supplierObj?.city, supplierObj?.state].filter(Boolean).join(', ')

  // Valor atual do recibo a imprimir
  const valorRecibo =
    modalidade === 'integral' ? totalIntegral : Number(activeInstallment?.amount || 0)

  const valorExtenso = numberToWordsBRL(valorRecibo)

  // Data do recibo: data de quitação ou data de vencimento ou hoje
  const dataRecibo = activeInstallment?.paid_at
    ? formatDate2Digits(activeInstallment.paid_at)
    : activeInstallment?.due_date
      ? formatDate2Digits(activeInstallment.due_date)
      : formatDate2Digits(new Date())

  const numeroNF = activeInstallment?.invoice_number || entry.invoice_number || ''

  const formaPgto =
    paymentMethodName ||
    (activeInstallment?.expand?.payment_method as any)?.name ||
    (entry.expand?.payment_method as any)?.name ||
    'NÃO INFORMADA'

  const statusLabel =
    activeInstallment?.status === 'pago' || activeInstallment?.paid_at
      ? 'PAGO / LIQUIDADO'
      : activeInstallment?.status === 'vencido'
        ? 'VENCIDO (EM ABERTO)'
        : 'EM ABERTO (A VENCER)'

  const isQuitado = Boolean(activeInstallment?.paid_at || activeInstallment?.status === 'pago')

  // Dados formatados do perfil da empresa (apenas valores reais da coleção)
  const companyTradeName = (companyProfile?.trade_name || '').trim().toUpperCase()
  const companyLegalName = (companyProfile?.legal_name || '').trim().toUpperCase()
  const companyHeaderName = (companyTradeName || companyLegalName).toUpperCase()
  const companyCnpj = (companyProfile?.cnpj || '').trim().toUpperCase()
  const companyCity = (companyProfile?.city || '').trim().toUpperCase()
  const companyState = (companyProfile?.state || '').trim().toUpperCase()
  const companyCityState = [companyCity, companyState].filter(Boolean).join(' - ')
  const companyPhone = (companyProfile?.phone || '').trim().toUpperCase()
  const companyWhatsApp = (companyProfile?.whatsapp || '').trim().toUpperCase()
  const companyEmail = (companyProfile?.email || '').trim().toUpperCase()

  // Montagem do endereço completo da empresa
  const companyAddressParts: string[] = []
  if (companyProfile?.address?.trim()) {
    let street = companyProfile.address.trim()
    if (companyProfile.number?.trim()) {
      street += `, ${companyProfile.number.trim()}`
    }
    if (companyProfile.complement?.trim()) {
      street += ` - ${companyProfile.complement.trim()}`
    }
    companyAddressParts.push(street)
  }
  if (companyProfile?.neighborhood?.trim()) {
    companyAddressParts.push(companyProfile.neighborhood.trim())
  }
  if (companyCityState) {
    companyAddressParts.push(companyCityState)
  }
  if (companyProfile?.postal_code?.trim()) {
    companyAddressParts.push(`CEP ${companyProfile.postal_code.trim()}`)
  }
  const companyFullAddress = companyAddressParts.join(' · ').toUpperCase()

  // Contatos combinados para cabeçalho
  const companyContacts = [
    companyPhone ? `TEL: ${companyPhone}` : '',
    companyWhatsApp ? `WHATSAPP: ${companyWhatsApp}` : '',
    companyEmail ? `E-MAIL: ${companyEmail}` : '',
  ]
    .filter(Boolean)
    .join(' · ')

  const companyLogoUrl = getCompanyLogoUrl(companyProfile)

  // Cidade e estado para linha de data (se cadastrado, senão vazio)
  const localDataRecibo = companyCityState ? `${companyCityState}, ${dataRecibo}` : dataRecibo

  const handlePrint = () => {
    const originalTitle = document.title
    const docPrefix = companyTradeName || companyLegalName || 'RECIBO'
    const tituloDoc =
      `${docPrefix} - ${partyName} - ${formatCurrencyBRL(valorRecibo)}`.toUpperCase()
    document.title = tituloDoc
    document.body.classList.add('printing-receipt')

    setTimeout(() => {
      try {
        window.print()
      } finally {
        setTimeout(() => {
          document.title = originalTitle
          document.body.classList.remove('printing-receipt')
        }, 1000)
      }
    }, 200)
  }

  return (
    <div>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl border-[#DCE8D6] dark:border-[#2C3629] dark:bg-[#1C221A] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] dark:text-white uppercase flex items-center gap-2">
              <Printer className="h-5 w-5 text-[#5B8C51]" />
              IMPRIMIR RECIBO DE PAGAMENTO
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96] uppercase">
              ESCOLHA SE DESEJA IMPRIMIR O RECIBO INTEGRAL DO LANÇAMENTO OU O RECIBO ESPECÍFICO DE
              UMA PARCELA.
            </DialogDescription>
          </DialogHeader>

          {/* ESCOLHA DA MODALIDADE: INTEGRAL OU PARCELA */}
          <div className="space-y-4 pt-2 text-xs">
            <div className="p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6] dark:border-[#2C3629] space-y-3">
              <Label className="font-bold text-xs text-[#22301E] dark:text-white uppercase">
                SELEÇÃO DO TIPO DE RECIBO
              </Label>
              <RadioGroup
                value={modalidade}
                onValueChange={(val: any) => {
                  setModalidade(val)
                  if (val === 'parcela' && !selectedEntryId && installmentsList.length > 0) {
                    setSelectedEntryId(installmentsList[0].id)
                  }
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                <label
                  htmlFor="recibo-opt-integral"
                  className={`p-3 rounded-xl border-2 flex items-start gap-3 cursor-pointer transition-all ${
                    modalidade === 'integral'
                      ? 'bg-white dark:bg-[#20291D] border-[#5B8C51] ring-2 ring-[#5B8C51]/20 shadow-xs'
                      : 'bg-white/70 dark:bg-[#1A2117] border-[#DCE8D6] dark:border-[#2C3629] hover:border-[#8FB887]'
                  }`}
                >
                  <RadioGroupItem value="integral" id="recibo-opt-integral" className="mt-0.5" />
                  <div className="space-y-0.5 min-w-0">
                    <span className="font-bold text-xs text-[#22301E] dark:text-white uppercase block">
                      RECIBO INTEGRAL (TOTAL)
                    </span>
                    <span className="font-mono font-bold text-sm text-[#3F6B37] dark:text-[#8FC982] block">
                      {formatCurrencyBRL(totalIntegral)}
                    </span>
                    <span className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] uppercase block">
                      EMITE O RECIBO DO VALOR TOTAL CONSOLIDADO
                    </span>
                  </div>
                </label>

                <label
                  htmlFor="recibo-opt-parcela"
                  className={`p-3 rounded-xl border-2 flex items-start gap-3 cursor-pointer transition-all ${
                    modalidade === 'parcela'
                      ? 'bg-white dark:bg-[#20291D] border-[#5B8C51] ring-2 ring-[#5B8C51]/20 shadow-xs'
                      : 'bg-white/70 dark:bg-[#1A2117] border-[#DCE8D6] dark:border-[#2C3629] hover:border-[#8FB887]'
                  }`}
                >
                  <RadioGroupItem value="parcela" id="recibo-opt-parcela" className="mt-0.5" />
                  <div className="space-y-0.5 min-w-0">
                    <span className="font-bold text-xs text-[#22301E] dark:text-white uppercase block">
                      RECIBO DA PARCELA
                    </span>
                    <span className="font-mono font-bold text-sm text-[#3F6B37] dark:text-[#8FC982] block">
                      {modalidade === 'parcela' && activeInstallment
                        ? formatCurrencyBRL(activeInstallment.amount)
                        : 'ESCOLHER PARCELA'}
                    </span>
                    <span className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] uppercase block">
                      EMITE O RECIBO DA PARCELA INDIVIDUAL
                    </span>
                  </div>
                </label>
              </RadioGroup>

              {/* SELEÇÃO DA PARCELA ESPECÍFICA */}
              {modalidade === 'parcela' && (
                <div className="pt-2 border-t border-[#DCE8D6] dark:border-[#2C3629] space-y-2">
                  <Label className="font-semibold text-[11px] text-[#22301E] dark:text-white uppercase">
                    SELECIONE A PARCELA A SER IMPRESSA:
                  </Label>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {installmentsList.map((inst, idx) => {
                      const isSelected =
                        selectedEntryId === inst.id ||
                        (!selectedEntryId && inst.id === entry.id) ||
                        (!selectedEntryId && idx === 0)
                      const isInstPaid = Boolean(inst.paid_at || inst.status === 'pago')
                      const parcelNum = inst.installment_number || idx + 1
                      const totalNum = inst.total_installments || installmentsList.length

                      return (
                        <div
                          key={inst.id}
                          onClick={() => setSelectedEntryId(inst.id)}
                          className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-[#EDF4E9] dark:bg-[#20291D] border-[#5B8C51] font-bold ring-1 ring-[#5B8C51]'
                              : 'bg-white dark:bg-[#1A2117] border-[#DCE8D6] dark:border-[#2C3629] hover:bg-[#F8FAF7]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-xs text-[#3F6B37] dark:text-[#8FC982] uppercase">
                              PARCELA {formatZeroPad(parcelNum, 2)} / {formatZeroPad(totalNum, 2)}
                            </span>
                            <span className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                              VENC: {formatDate2Digits(inst.due_date)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-xs font-bold text-[#22301E] dark:text-white">
                              {formatCurrencyBRL(inst.amount)}
                            </span>
                            {isInstPaid ? (
                              <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7] uppercase">
                                PAGA
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-[#FFF8E6] text-[#A66C06] border border-[#FCE19D] uppercase">
                                EM ABERTO
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* PRÉVIA VISUAL DO RECIBO QUE SERÁ IMPRESSO */}
            <div className="border-2 border-dashed border-[#8FB887] dark:border-[#3A4C36] rounded-2xl p-4 bg-white dark:bg-[#182015] space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-[#DCE8D6] dark:border-[#2C3629]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#5B8C51]">
                  PRÉ-VISUALIZAÇÃO DO RECIBO
                </span>
                <span className="font-mono text-[11px] font-bold text-[#22301E] dark:text-white uppercase">
                  {numeroReciboFormatado}
                </span>
              </div>

              {/* Cabeçalho do Recibo */}
              <div className="text-center space-y-0.5">
                {isLoadingProfile ? (
                  <div className="h-10 flex items-center justify-center">
                    <span className="text-[10px] text-gray-400 uppercase font-mono">
                      CARREGANDO DADOS DA EMPRESA...
                    </span>
                  </div>
                ) : companyProfile && companyHeaderName ? (
                  <>
                    <h3 className="font-bold text-sm tracking-wide text-[#22301E] dark:text-white uppercase">
                      {companyHeaderName}
                    </h3>
                    {companyLegalName &&
                      companyTradeName &&
                      companyLegalName !== companyTradeName && (
                        <p className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                          {companyLegalName}
                        </p>
                      )}
                    {(companyCnpj || companyCityState) && (
                      <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] font-mono uppercase">
                        {[companyCnpj ? `CNPJ: ${companyCnpj}` : '', companyCityState]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    {companyFullAddress && (
                      <p className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                        {companyFullAddress}
                      </p>
                    )}
                    {companyContacts && (
                      <p className="text-[10px] text-[#5B8C51] font-semibold uppercase">
                        {companyContacts}
                      </p>
                    )}
                  </>
                ) : null}
              </div>

              {/* Badge de Valor em Destaque */}
              <div className="p-3 rounded-xl bg-[#EDF4E9] dark:bg-[#20291D] border border-[#8FB887]/50 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#6E7A68] dark:text-[#9AAB96] block">
                    VALOR DO RECIBO:
                  </span>
                  <span className="font-serif italic font-bold text-xl text-[#22301E] dark:text-white">
                    {formatCurrencyBRL(valorRecibo)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase text-[#6E7A68] dark:text-[#9AAB96] block">
                    STATUS:
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${
                      isQuitado
                        ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#A5D6A7]'
                        : 'bg-[#FFF8E6] text-[#A66C06] border-[#FCE19D]'
                    }`}
                  >
                    {isQuitado ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {statusLabel}
                  </span>
                </div>
              </div>

              {/* Declaração de Recebimento / Pagamento */}
              <div className="p-3 rounded-xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6] dark:border-[#2C3629] space-y-1.5 text-xs text-[#22301E] dark:text-[#E2ECE0]">
                <p className="leading-relaxed uppercase">
                  {isReceivable ? (
                    <>
                      RECEBEMOS DE <strong>{partyName}</strong>
                      {partyDocument ? ` (CPF/CNPJ: ${partyDocument})` : ''} A IMPORTÂNCIA DE{' '}
                      <strong>{formatCurrencyBRL(valorRecibo)}</strong> (
                      <span className="font-semibold italic">{valorExtenso}</span>).
                    </>
                  ) : (
                    <>
                      PAGAMOS A <strong>{partyName}</strong>
                      {partyDocument ? ` (CPF/CNPJ: ${partyDocument})` : ''} A IMPORTÂNCIA DE{' '}
                      <strong>{formatCurrencyBRL(valorRecibo)}</strong> (
                      <span className="font-semibold italic">{valorExtenso}</span>).
                    </>
                  )}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#DCE8D6] dark:border-[#2C3629] text-[11px] font-mono">
                  <div>
                    <span className="text-[#6E7A68] dark:text-[#9AAB96] block">REFERENTE A:</span>
                    <span className="font-bold uppercase text-[#22301E] dark:text-white">
                      {descricaoReciboLimpa}
                      {numeroNF ? ` · NF: ${numeroNF}` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6E7A68] dark:text-[#9AAB96] block">
                      FORMA DE PAGAMENTO:
                    </span>
                    <span className="font-bold uppercase text-[#22301E] dark:text-white">
                      {formaPgto}
                    </span>
                  </div>
                </div>

                {modalidade === 'parcela' && activeInstallment && (
                  <div className="pt-1 text-[11px] font-mono text-[#3F6B37] dark:text-[#8FC982] uppercase">
                    PARCELA: {formatZeroPad(activeInstallment.installment_number || 1, 2)} DE{' '}
                    {formatZeroPad(
                      activeInstallment.total_installments || installmentsList.length,
                      2,
                    )}{' '}
                    · VENCIMENTO: {formatDate2Digits(activeInstallment.due_date)}
                  </div>
                )}
              </div>

              {/* Linha de Data e Assinatura */}
              <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] uppercase">
                <span className="font-mono text-[#6E7A68] dark:text-[#9AAB96]">
                  {localDataRecibo}
                </span>
                <div className="text-center min-w-[200px]">
                  <div className="border-b border-[#22301E] dark:border-white w-48 mx-auto mb-1" />
                  <span className="font-bold text-[10px] text-[#22301E] dark:text-white block">
                    {companyHeaderName || 'EMITENTE'}
                  </span>
                  <span className="text-[9px] text-[#6E7A68] dark:text-[#9AAB96] block">
                    {isReceivable
                      ? 'ASSINATURA DO EMITENTE / BENEFICIÁRIO'
                      : 'ASSINATURA DO RESPONSÁVEL'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs font-bold uppercase"
            >
              FECHAR
            </Button>

            <Button
              type="button"
              onClick={handlePrint}
              className="h-10 px-5 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase shadow-sm flex items-center justify-center gap-2"
            >
              <Printer className="h-4 w-4" />
              IMPRIMIR RECIBO (A4)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Documento de impressão renderizado via Portal direto no document.body (FORA do Dialog:
          se ficar dentro da subárvore do Dialog, o Radix tenta remover o nó do portal durante
          a animação de saída e dispara "Failed to execute 'removeChild' on 'Node'").
          Garante que ao imprimir o recibo o documento saia da logo para baixo,
          sem barra superior, menu lateral ou rodapé do sistema. */}
      {typeof document !== 'undefined' &&
        open &&
        createPortal(
          <div className="receipt-print-portal" id="receipt-print-area">
            <div className="text-black bg-white p-6 font-sans max-w-[194mm] mx-auto text-xs">
              {/* Cabeçalho Empresa com Logo e Dados */}
              <div className="border-b-2 border-black pb-3 mb-4 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  {companyLogoUrl && !logoFailed ? (
                    <div className="h-14 w-20 max-w-[90px] bg-white rounded flex items-center justify-center shrink-0 overflow-hidden">
                      <img
                        src={companyLogoUrl}
                        alt={companyHeaderName}
                        onError={() => setLogoFailed(true)}
                        className="max-h-14 max-w-full w-auto h-auto object-contain"
                      />
                    </div>
                  ) : null}
                  <div className="space-y-0.5 min-w-0">
                    {companyHeaderName && (
                      <h1 className="font-bold text-base tracking-wide uppercase leading-tight">
                        {companyHeaderName}
                      </h1>
                    )}
                    {companyLegalName &&
                      companyTradeName &&
                      companyLegalName !== companyTradeName && (
                        <p className="text-[10px] uppercase text-gray-700">{companyLegalName}</p>
                      )}
                    {(companyCnpj || companyCityState) && (
                      <p className="text-[10px] font-mono uppercase">
                        {[companyCnpj ? `CNPJ: ${companyCnpj}` : '', companyCityState]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    {companyFullAddress && (
                      <p className="text-[9.5px] uppercase text-gray-700">{companyFullAddress}</p>
                    )}
                    {companyContacts && (
                      <p className="text-[9px] uppercase text-gray-600">{companyContacts}</p>
                    )}
                  </div>
                </div>
                <div className="text-right font-mono shrink-0">
                  <span className="text-sm font-bold block">{numeroReciboFormatado}</span>
                  <span className="text-[10px] block">{dataRecibo}</span>
                </div>
              </div>

              {/* Título do Documento */}
              <div className="text-center my-4 py-2 border-y border-black bg-gray-50">
                <h2 className="font-bold text-sm tracking-widest uppercase">
                  RECIBO DE PAGAMENTO {modalidade === 'integral' ? '· INTEGRAL' : '· DA PARCELA'}
                </h2>
              </div>

              {/* Box de Valor em Destaque */}
              <div className="border-2 border-black p-3 mb-4 flex items-center justify-between">
                <span className="text-xs font-bold uppercase">VALOR:</span>
                <span className="font-mono text-xl font-black">
                  {formatCurrencyBRL(valorRecibo)}
                </span>
              </div>

              {/* Corpo do Recibo */}
              <div className="border border-black p-4 mb-4 space-y-3 leading-relaxed">
                <p className="uppercase text-justify">
                  {isReceivable ? (
                    <>
                      RECEBEMOS DE <strong>{partyName}</strong>
                      {partyDocument ? `, INSCRITO NO CPF/CNPJ SOB O N.º ${partyDocument}` : ''}
                      {partyAddress ? `, COM ENDEREÇO EM ${partyAddress}` : ''}, A QUANTIA DE{' '}
                      <strong>{formatCurrencyBRL(valorRecibo)}</strong> (
                      <strong>{valorExtenso}</strong>
                      ).
                    </>
                  ) : (
                    <>
                      PAGAMOS A <strong>{partyName}</strong>
                      {partyDocument ? `, INSCRITO NO CPF/CNPJ SOB O N.º ${partyDocument}` : ''}
                      {partyAddress ? `, COM ENDEREÇO EM ${partyAddress}` : ''}, A QUANTIA DE{' '}
                      <strong>{formatCurrencyBRL(valorRecibo)}</strong> (
                      <strong>{valorExtenso}</strong>
                      ).
                    </>
                  )}
                </p>

                <div className="border-t border-gray-400 pt-2 space-y-1 font-mono text-[11px] uppercase">
                  <p>
                    <strong>REFERENTE A:</strong> {descricaoReciboLimpa}
                    {numeroNF ? ` · NF: ${numeroNF}` : ''}
                  </p>
                  {modalidade === 'parcela' && activeInstallment && (
                    <p>
                      <strong>PARCELA:</strong>{' '}
                      {formatZeroPad(activeInstallment.installment_number || 1, 2)} DE{' '}
                      {formatZeroPad(
                        activeInstallment.total_installments || installmentsList.length,
                        2,
                      )}{' '}
                      · <strong>VENCIMENTO:</strong> {formatDate2Digits(activeInstallment.due_date)}
                    </p>
                  )}
                  <p>
                    <strong>FORMA DE PAGAMENTO:</strong> {formaPgto}
                  </p>
                  <p>
                    <strong>SITUAÇÃO DO TÍTULO:</strong> {statusLabel}
                    {activeInstallment?.paid_at
                      ? ` (LIQUIDADO EM ${formatDate2Digits(activeInstallment.paid_at)})`
                      : ''}
                  </p>
                </div>
              </div>

              {/* Linha de Fechamento e Assinatura */}
              <div className="mt-8 pt-4">
                <p className="text-right font-mono uppercase mb-8">{localDataRecibo}</p>

                <div className="grid grid-cols-2 gap-8 text-center pt-4">
                  <div>
                    <div className="border-b border-black w-48 mx-auto mb-1" />
                    <span className="font-bold text-[10px] uppercase block">
                      {companyHeaderName || 'EMITENTE'}
                    </span>
                    <span className="text-[9px] uppercase block">
                      {isReceivable ? 'EMITENTE / BENEFICIÁRIO' : 'EMITENTE / PAGADOR'}
                    </span>
                  </div>
                  <div>
                    <div className="border-b border-black w-48 mx-auto mb-1" />
                    <span className="font-bold text-[10px] uppercase block">{partyName}</span>
                    <span className="text-[9px] uppercase block">
                      {isReceivable ? 'PAGADOR / CLIENTE' : 'FAVORECIDO / BENEFICIÁRIO'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
