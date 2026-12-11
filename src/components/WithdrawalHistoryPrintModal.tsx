import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CompanyLogoImage } from '@/components/CompanyLogoImage'
import { formatDateTime2Digits, formatZeroPad } from '@/lib/formatters'
import type { CompanyProfileModel } from '@/services/companyProfile'
import type { OsItemWithdrawal } from '@/lib/osItemWithdrawal'
import type { ClientModel } from '@/services/clients'

/**
 * [0.0.965] Folha de impressão dedicada do HISTÓRICO DE RETIRADAS da OS.
 *
 * Renderizada via Portal em document.body (FORA da subárvore do Dialog — mesmo
 * padrão do ReciboPagamentoModal, evita removeChild do Radix). Na tela fica
 * oculta (classe hidden-print); ao imprimir, o CSS global de impressão esconde
 * TODO o app e exibe apenas `.withdrawal-print-portal` (ver main.css).
 */

export interface WithdrawalHistoryPrintModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Linhas consolidadas de retirada (item + registro) */
  rows: Array<{ itemLabel: string; w: OsItemWithdrawal }>
  /** Número oficial da OS (ex.: "123/26") */
  officialNumber: string
  /** Cliente da OS (para a linha de referência) */
  client: ClientModel | null
  companyProfile: CompanyProfileModel | null
}

export function WithdrawalHistoryPrintModal({
  open,
  onOpenChange,
  rows,
  officialNumber,
  client,
  companyProfile,
}: WithdrawalHistoryPrintModalProps) {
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

  const companyAddressParts: string[] = []
  if (companyProfile?.address?.trim()) {
    let street = companyProfile.address.trim()
    if (companyProfile.number?.trim()) street += `, ${companyProfile.number.trim()}`
    if (companyProfile.complement?.trim()) street += ` - ${companyProfile.complement.trim()}`
    companyAddressParts.push(street)
  }
  if (companyProfile?.neighborhood?.trim()) {
    companyAddressParts.push(companyProfile.neighborhood.trim())
  }
  if (companyCityState) companyAddressParts.push(companyCityState)
  if (companyProfile?.postal_code?.trim()) {
    companyAddressParts.push(`CEP ${companyProfile.postal_code.trim()}`)
  }
  const companyFullAddress = companyAddressParts.join(' · ').toUpperCase()

  const companyContacts = [
    companyPhone ? `TEL: ${companyPhone}` : '',
    companyWhatsApp ? `WHATSAPP: ${companyWhatsApp}` : '',
    companyEmail ? `E-MAIL: ${companyEmail}` : '',
  ]
    .filter(Boolean)
    .join(' · ')

  const clientName = (client?.trade_name || client?.name || '').toUpperCase()

  const totalPieces = rows.reduce((sum, r) => sum + (Number(r.w.quantity) || 0), 0)
  const printDate = formatDateTime2Digits(new Date())

  // [0.0.1327] @page A4 PAISAGEM injetado durante a sessão de impressão (mesmo
  // mecanismo do LabelPrintSheet): a folha já sai deitada, sem o usuário ter que
  // trocar RETRATO → PAISAGEM na caixa de imprimir. Removido ao encerrar.
  //
  // [0.0.1329] REGRESSÃO CORRIGIDA (contaminação da OS inteira): o efeito
  // appendava o <style> INCONDICIONALMENTE, inclusive com open=false (a ficha
  // da OS monta o modal fechado) —
  // o @page landscape ficava colado no <head> mesmo ANTES de abrir o modal e,
  // depois do primeiro abrir/fechar, para sempre. Com isso a impressão da OS
  // INTEIRA (OrderPrintView) saía deitada e a caixa de imprimir perdia a
  // alternância retrato/paisagem (@page com size fixo trava a orientação do
  // Chromium). Agora o <style> só existe ENQUANTO o modal está aberto: a folha
  // da OS volta a ser RETRATO (padrão do app, main.css @page A4 portrait) e o
  // usuário volta a poder alternar a orientação na caixa de imprimir.
  useEffect(() => {
    if (!open) return
    const style = document.createElement('style')
    style.id = 'withdrawal-history-landscape-page-rule'
    style.textContent = '@media print { @page { size: A4 landscape; margin: 8mm 8mm 10mm 8mm; } }'
    document.head.appendChild(style)
    return () => {
      document.getElementById('withdrawal-history-landscape-page-rule')?.remove()
    }
  }, [open])

  const handlePrint = () => {
    const originalTitle = document.title
    const docPrefix = companyTradeName || companyLegalName || 'OS'
    document.title = `${docPrefix} - HISTORICO DE RETIRADAS ${officialNumber || ''}`.toUpperCase()
    document.body.classList.add('printing-withdrawal-history')

    setTimeout(() => {
      try {
        window.print()
      } finally {
        setTimeout(() => {
          document.title = originalTitle
          document.body.classList.remove('printing-withdrawal-history')
        }, 1000)
      }
    }, 200)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-[95vw] sm:max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl border-[#DCE8D6] dark:border-[#2C3629] dark:bg-[#1C221A] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] dark:text-white uppercase flex items-center gap-2">
              <Printer className="h-5 w-5 text-[#2070A0]" />
              IMPRIMIR HISTÓRICO DE RETIRADAS
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96] uppercase">
              FOLHA DE IMPRESSÃO INSTITUCIONAL DO HISTÓRICO DE RETIRADAS DESTA ORDEM DE SERVIÇO.
            </DialogDescription>
          </DialogHeader>

          <div className="pt-2 text-xs text-[#6E7A68] dark:text-[#9AAB96] uppercase space-y-1">
            <p>
              <span className="font-bold text-[#22301E] dark:text-white">ORDEM DE SERVIÇO:</span>{' '}
              {officialNumber || '—'}
            </p>
            <p>
              <span className="font-bold text-[#22301E] dark:text-white">CLIENTE:</span>{' '}
              {clientName || '—'}
            </p>
            <p>
              <span className="font-bold text-[#22301E] dark:text-white">REGISTROS:</span>{' '}
              {rows.length} ·{' '}
              <span className="font-bold text-[#22301E] dark:text-white">PEÇAS:</span> {totalPieces}
            </p>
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
              disabled={rows.length === 0}
              className="h-10 rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-bold uppercase inline-flex items-center gap-1.5"
            >
              <Printer className="h-4 w-4" />
              IMPRIMIR AGORA
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Documento de impressão — Portal direto no document.body (FORA do Dialog:
          o Radix remove nós do portal durante a animação de saída e dispara
          "Failed to execute 'removeChild'"). Oculto na tela; visível só na
          impressão pelo CSS global (printing-withdrawal-history). */}
      {typeof document !== 'undefined' &&
        open &&
        createPortal(
          <div className="withdrawal-print-portal" id="withdrawal-history-print-area">
            {/* [0.0.1327] PAISAGEM: folha útil ~279mm (297 − margens @page 8/8) e
                padding menor — o conteúdo aproveita a largura da folha deitada. */}
            <div className="text-black bg-white p-4 font-sans w-[279mm] mx-auto text-xs">
              {/* Cabeçalho institucional (mesmo padrão das demais impressões do sistema) */}
              <div className="border-b-2 border-black pb-3 mb-4 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <CompanyLogoImage profile={companyProfile} boxClassName="h-16 w-28" />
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
                  {/* [0.0.1254] officialNumber JÁ chega formatado como "OS nº 1197/26"
                      (formatOrderOfficialNumber) — não envolver de novo, isso duplicava
                      o identificador no cabeçalho ("OS nº OS nº 1197/26"). */}
                  <span className="text-sm font-bold block">
                    {officialNumber ? officialNumber : 'ORDEM DE SERVIÇO'}
                  </span>
                  <span className="text-[10px] block">{printDate}</span>
                </div>
              </div>

              {/* Título do documento */}
              <div className="text-center my-4 py-2 border-y border-black bg-gray-50">
                <h2 className="font-bold text-sm tracking-widest uppercase">
                  HISTÓRICO DE RETIRADAS
                </h2>
              </div>

              {/* Linha de referência (cliente) */}
              <div className="mb-3 flex flex-col sm:flex-row justify-between gap-2 font-mono text-[11px] uppercase">
                <span>
                  <strong>CLIENTE:</strong> {clientName || '—'}
                </span>
                <span>
                  <strong>EMITIDO EM:</strong> {printDate}
                </span>
              </div>

              {/* Tabela do histórico — [0.0.1254] larguras fixas por coluna (A4):
                  a soma fecha em 100% e o ITEM respira; células alinhadas ao topo
                  para linhas de 2+ linhas de descrição não desalinharem o QTD.
                  [0.0.1259] Identidade visual da tabela de itens da OS impressa
                  (referência do usuário): cabeçalho com FUNDO AZUL INSTITUCIONAL
                  #2070A0, TEXTO BRANCO em MAIÚSCULAS (py-1.5/px-2.5, text-[9.5px]),
                  linhas de dados com texto escuro sobre fundo branco e bordas finas
                  #DCE8D6 (sem zebrado). Cores garantidas no PDF via
                  print-color-adjust: exact (ver main.css). */}
              {/* [0.0.1328] break-words nos <th>/<td> de texto: com table-fixed +
                  larguras fixas, uma palavra/cabeçalho mais largo que a coluna
                  quebraria no meio e vazaria (visível no print do usuário) —
                  agora cabe dentro da própria célula, em quantas linhas
                  forem necessárias. */}
              <table className="w-full table-fixed text-left text-[11px] border-collapse [&_th]:break-words [&_td]:break-words">
                {/* [0.0.1318] FATIA B parte 2 — mesmas frações das colunas do PDF
                    (withdrawalHistoryPdf.ts): 3 colunas novas do portador completo.
                    [0.0.1327] frações refeitas para a folha PAISAGEM (somam 100%),
                    idênticas às do PDF dedicado. */}
                <colgroup>
                  {/* [0.0.1328] frações reequilibradas — IDÊNTICAS às do PDF
                      (withdrawalHistoryPdf.ts COLUMNS): RESP. PELA ENTREGA e
                      OBSERVAÇÃO ganham espaço e o cabeçalho não invade a PLACA. */}
                  <col className="w-[17.5%]" />
                  <col className="w-[3.2%]" />
                  <col className="w-[11.5%]" />
                  <col className="w-[7.5%]" />
                  <col className="w-[5.5%]" />
                  <col className="w-[12.5%]" />
                  <col className="w-[9%]" />
                  <col className="w-[14%]" />
                  <col className="w-[9%]" />
                  <col className="w-[10.3%]" />
                </colgroup>
                <thead>
                  <tr className="bg-[#2070A0] text-white font-semibold border-b border-[#2070A0] text-left">
                    <th className="py-1.5 px-2.5 border border-[#2070A0] font-bold uppercase text-[9.5px] align-top">
                      ITEM
                    </th>
                    <th className="py-1.5 px-2.5 border border-[#2070A0] font-bold uppercase text-[9.5px] text-center align-top">
                      QTD
                    </th>
                    <th className="py-1.5 px-2.5 border border-[#2070A0] font-bold uppercase text-[9.5px] align-top">
                      RESPONSÁVEL PELA RETIRADA
                    </th>
                    <th className="py-1.5 px-2.5 border border-[#2070A0] font-bold uppercase text-[9.5px] align-top">
                      CPF
                    </th>
                    <th className="py-1.5 px-2.5 border border-[#2070A0] font-bold uppercase text-[9.5px] align-top">
                      PLACA
                    </th>
                    <th className="py-1.5 px-2.5 border border-[#2070A0] font-bold uppercase text-[9.5px] align-top">
                      RESP. PELA ENTREGA AO CLIENTE/PORTADOR
                    </th>
                    <th className="py-1.5 px-2.5 border border-[#2070A0] font-bold uppercase text-[9.5px] align-top">
                      AUTORIZADO POR
                    </th>
                    <th className="py-1.5 px-2.5 border border-[#2070A0] font-bold uppercase text-[9.5px] align-top">
                      OBSERVAÇÃO
                    </th>
                    <th className="py-1.5 px-2.5 border border-[#2070A0] font-bold uppercase text-[9.5px] align-top">
                      MARCADO POR
                    </th>
                    <th className="py-1.5 px-2.5 border border-[#2070A0] font-bold uppercase text-[9.5px] align-top">
                      DATA/HORA
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="py-4 text-center border border-[#DCE8D6] text-gray-600 uppercase"
                      >
                        NENHUMA RETIRADA REGISTRADA PARA ESTA ORDEM DE SERVIÇO.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r, i) => (
                      <tr key={r.w.id || i} className="break-inside-avoid align-top">
                        <td className="py-2 px-2.5 border border-[#DCE8D6] uppercase leading-snug text-gray-900">
                          {r.itemLabel}
                        </td>
                        <td className="py-2 px-2.5 border border-[#DCE8D6] text-center font-mono font-bold text-gray-900">
                          {Number(r.w.quantity) || 0}
                        </td>
                        <td className="py-2 px-2.5 border border-[#DCE8D6] uppercase leading-snug text-gray-900">
                          {r.w.picked_up_by || '—'}
                        </td>
                        {/* [0.0.1327] CORREÇÃO: a célula do CPF não existia e os
                            valores seguintes saíam deslocados (CPF na coluna PLACA
                            etc. — visível no print do usuário). */}
                        <td className="py-2 px-2.5 border border-[#DCE8D6] font-mono text-gray-700">
                          {(r.w as any).picked_up_cpf || '—'}
                        </td>
                        <td className="py-2 px-2.5 border border-[#DCE8D6] font-mono text-gray-700">
                          {r.w.picked_up_placa || '—'}
                        </td>
                        {/* [0.0.1318] FATIA B parte 2 — portador completo, mesmo
                            conteúdo dos values do PDF (osItemWithdrawal.ts) */}
                        <td className="py-2 px-2.5 border border-[#DCE8D6] uppercase leading-snug text-gray-700">
                          {r.w.colaborador_filial || '—'}
                        </td>
                        <td className="py-2 px-2.5 border border-[#DCE8D6] uppercase leading-snug text-gray-700">
                          {r.w.entrega_autorizacao?.autorizador_nome || '—'}
                        </td>
                        <td className="py-2 px-2.5 border border-[#DCE8D6] uppercase leading-snug text-gray-700">
                          {r.w.observacao || '—'}
                        </td>
                        <td className="py-2 px-2.5 border border-[#DCE8D6] uppercase leading-snug text-gray-900">
                          {r.w.marked_by_name || r.w.marked_by || '—'}
                        </td>
                        <td className="py-2 px-2.5 border border-[#DCE8D6] font-mono text-gray-700">
                          {formatDateTime2Digits(r.w.marked_at) || '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {rows.length > 0 && (
                  <tfoot>
                    <tr className="bg-[#EBF3F8]">
                      <td
                        colSpan={2}
                        className="py-2.5 px-2.5 border border-[#DCE8D6] font-bold uppercase text-gray-900 text-right"
                      >
                        TOTAL DE PEÇAS
                      </td>
                      <td
                        colSpan={8}
                        className="py-2.5 px-2.5 border border-[#DCE8D6] font-mono font-bold text-gray-900"
                      >
                        {totalPieces}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>

              {/* Rodapé de assinatura — [0.0.1254] linhas de assinatura mais longas
                  e distribuídas nas margens da A4 */}
              <div className="mt-16 flex flex-row justify-between items-end gap-6 text-[10px] uppercase">
                <div className="text-center w-[38%]">
                  <div className="border-b border-black w-full mb-1.5" />
                  <span className="font-bold block">RESPONSÁVEL PELA ENTREGA</span>
                </div>
                <div className="text-center w-[38%]">
                  <div className="border-b border-black w-full mb-1.5" />
                  <span className="font-bold block">RESPONSÁVEL PELA RETIRADA</span>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
