import React from 'react'
import { FileText } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ServiceOrderModel } from '@/services/serviceOrders'
import { ClientModel } from '@/services/clients'

/**
 * [0.0.944/0.0.955] Balão de DADOS FISCAIS DO CLIENTE no contas a receber.
 * Mostra a NOTA do cliente (campo "nota"/observação fiscal do cadastro),
 * o TIPO DE NOTA e o CFOP — dados vindos preferencialmente do CADASTRO do
 * cliente; TIPO DE NOTA e CFOP caem para os valores da OS vinculada quando
 * o cadastro do cliente não os traz.
 * [0.0.955] Linha NF CLIENTE Nº: número da nota do cliente gravado na OS.
 * [0.0.981] Campo ÚNICO de NF do cliente: lê invoice_number da OS com
 * fallback para o legado invoice_client_number (OS antigas). Omitida quando vazio.
 */

export interface ClientFiscalInfo {
  note?: string
  noteType?: string
  cfop?: string
  /** [0.0.981] Número da NF emitida PELO CLIENTE (campo único da OS: invoice_number) */
  invoiceClientNumber?: string
}

/** Extrai a informação fiscal a partir do cadastro do cliente e da OS vinculada.
 */
export function extractClientFiscalInfo(
  client?: ClientModel | null,
  order?: ServiceOrderModel | null,
): ClientFiscalInfo {
  const c = client as unknown as Record<string, unknown> | undefined
  const o = order as unknown as Record<string, unknown> | undefined

  const pick = (obj: Record<string, unknown> | undefined, keys: string[]): string => {
    if (!obj) return ''
    for (const k of keys) {
      const v = obj[k]
      if (typeof v === 'string' && v.trim()) return v.trim()
    }
    return ''
  }

  const note =
    pick(c, ['nota', 'obs_fiscal', 'observacao_fiscal', 'fiscal_note', 'invoice_note']) ||
    pick(o, ['nota', 'obs_fiscal'])

  // Cadastro do cliente: o campo de tipo de nota é um SELECT (relation/option) —
  // pode vir como string simples ou como objeto expandido.
  let noteType = pick(c, ['tipo_de_nota', 'tipo_nota', 'note_type'])
  if (!noteType && c) {
    const raw = c['expand'] as Record<string, unknown> | undefined
    const rel = raw?.['tipo_de_nota'] as { name?: string } | undefined
    if (rel && typeof rel.name === 'string') noteType = rel.name
    else if (typeof rel === 'string') noteType = rel
  }
  if (!noteType) noteType = pick(o, ['invoice_client_type', 'tipo_nota', 'tipo_de_nota'])

  const cfop =
    pick(c, ['cfop', 'cfop_padrao', 'cfop_default']) || pick(o, ['invoice_client_cfop', 'cfop'])

  // [0.0.981] NF emitida PELO CLIENTE — campo ÚNICO da OS: invoice_number,
  // com fallback para o legado invoice_client_number (OS antigas)
  const invoiceClientNumber = pick(o, ['invoice_number', 'invoice_client_number'])

  return { note, noteType, cfop, invoiceClientNumber }
}

interface FinanceFiscalBalloonProps {
  client?: ClientModel | null
  order?: ServiceOrderModel | null
  /** Rótulo curto opcional (ex.: nome do cliente) mostrado dentro do balão */
  className?: string
}

export const FinanceFiscalBalloon: React.FC<FinanceFiscalBalloonProps> = ({ client, order }) => {
  const info = extractClientFiscalInfo(client, order)
  const hasAnything = Boolean(info.note || info.noteType || info.cfop || info.invoiceClientNumber)

  // Sem dados fiscais: nem renderiza o gatilho (evita balão vazio)
  if (!hasAnything) return null

  const rows: Array<{ label: string; value: string }> = []
  if (info.invoiceClientNumber)
    rows.push({ label: 'NF CLIENTE Nº', value: info.invoiceClientNumber })
  if (info.note) rows.push({ label: 'NOTA DO CLIENTE', value: info.note })
  if (info.noteType) rows.push({ label: 'TIPO DE NOTA', value: info.noteType })
  if (info.cfop) rows.push({ label: 'CFOP', value: info.cfop })

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="DADOS FISCAIS DO CLIENTE (NOTA / TIPO DE NOTA / CFOP)"
          aria-label="DADOS FISCAIS DO CLIENTE (NOTA / TIPO DE NOTA / CFOP)"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#E5EFF6] dark:bg-[#1B2838] text-[#2070A0] dark:text-[#64B5F6] border border-[#B8D0E3] dark:border-[#2C4258] hover:bg-[#D2E4F2] dark:hover:bg-[#243650] transition-colors cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        onClick={(e) => e.stopPropagation()}
        className="w-72 p-3 rounded-xl border-[#B8D0E3] dark:border-[#2C4258] bg-white dark:bg-[#131C28] shadow-xl z-[80]"
      >
        <p className="text-[10px] font-bold uppercase tracking-wide text-[#2070A0] dark:text-[#64B5F6] mb-2">
          DADOS FISCAIS DO CLIENTE
        </p>
        <div className="space-y-1.5">
          {rows.map((row) => (
            <div key={row.label} className="flex flex-col gap-0.5">
              <span className="text-[9px] font-bold uppercase text-[#6E7A68] dark:text-[#9AAB96]">
                {row.label}
              </span>
              <span className="text-[11px] text-[#22301E] dark:text-[#E2ECE0] whitespace-pre-wrap break-words">
                {row.value}
              </span>
            </div>
          ))}
          {/* [0.0.981] Solicitante e observação da nota gravados na OS (espelho da PS) */}
          {(order as unknown as Record<string, unknown> | undefined)?.requester_name && (
            <div className="flex flex-col gap-0.5">
              <span className="text-[9px] font-bold uppercase text-[#6E7A68] dark:text-[#9AAB96]">
                SOLICITANTE
              </span>
              <span className="text-[11px] text-[#22301E] dark:text-[#E2ECE0] break-words">
                {String((order as any).requester_name)}
              </span>
            </div>
          )}
          {(order as unknown as Record<string, unknown> | undefined)?.invoice_notes && (
            <div className="flex flex-col gap-0.5">
              <span className="text-[9px] font-bold uppercase text-[#6E7A68] dark:text-[#9AAB96]">
                OBSERVAÇÃO NO CORPO DA NOTA
              </span>
              <span className="text-[11px] text-[#22301E] dark:text-[#E2ECE0] whitespace-pre-wrap break-words">
                {String((order as any).invoice_notes)}
              </span>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
