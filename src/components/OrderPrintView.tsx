import React, { forwardRef } from 'react'
import type { ServiceOrderModel } from '@/services/serviceOrders'
import { formatOrderOfficialNumber } from '@/services/serviceOrders'
import {
  parseProposalItems,
  parseProposalInstallments,
  type ProposalItem,
  type ProposalInstallment,
} from '@/services/serviceProposals'

interface OrderPrintViewProps {
  order: Partial<ServiceOrderModel> & {
    items?: ProposalItem[] | string
    installments_data?: ProposalInstallment[] | string
    expand?: {
      client?: any
    }
  }
  hidePrices?: boolean
  hidePaymentTerms?: boolean
}

export const OrderPrintView = forwardRef<HTMLDivElement, OrderPrintViewProps>(
  ({ order, hidePrices = false, hidePaymentTerms = false }, ref) => {
    const items = parseProposalItems(order.items)
    const installments = parseProposalInstallments(order.installments_data)
    const client = order.expand?.client

    const formattedDate = order.issue_date
      ? new Date(order.issue_date).toLocaleDateString('pt-BR')
      : new Date().toLocaleDateString('pt-BR')

    const officialNumber = formatOrderOfficialNumber(
      order.number,
      order.order_seq,
      order.order_year,
    )

    return (
      <div
        ref={ref}
        className="w-full bg-white text-gray-900 p-8 font-sans leading-relaxed text-xs print:p-6"
        style={{ minHeight: '297mm' }}
      >
        {/* CABEÇALHO */}
        <div className="flex justify-between items-start border-b-2 border-emerald-800 pb-4 mb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-serif italic font-extrabold text-2xl tracking-tight text-emerald-900">
                MRT BUSMAR
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Corte e Dobra RJ
              </span>
            </div>
            <p className="text-[10px] text-gray-600 font-medium">
              MRT BUSMAR CORTE E DOBRA DE METAIS LTDA · CNPJ: 12.345.678/0001-90
            </p>
            <p className="text-[10px] text-gray-500">
              Avenida Brasil, 15000 - Penha Circular, Rio de Janeiro - RJ · Tel: (21) 97993-0116
            </p>
          </div>
          <div className="text-right">
            <div className="text-xl font-bold font-mono text-emerald-900">{officialNumber}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mt-0.5">
              Ordem de Serviço (OS)
            </div>
            <div className="text-[10px] text-gray-500 mt-1">Data: {formattedDate}</div>
            {hidePrices && (
              <span className="inline-block mt-1 px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-300 rounded text-[9px] font-bold uppercase">
                Versão Técnica (Sem Valores)
              </span>
            )}
          </div>
        </div>

        {/* DADOS DO CLIENTE & DADOS TÉCNICOS */}
        <div className="grid grid-cols-2 gap-4 mb-5">
          {/* Cliente */}
          <div className="border border-gray-200 rounded-lg p-3 bg-gray-50/50">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 mb-1 border-b border-gray-200 pb-1">
              Dados do Cliente
            </div>
            <div className="space-y-0.5">
              <p className="font-bold text-gray-900 text-[11px]">{client?.name || 'Cliente'}</p>
              {client?.cnpj && <p className="text-gray-600">CNPJ: {client.cnpj}</p>}
              {client?.cpf && <p className="text-gray-600">CPF: {client.cpf}</p>}
              {client?.state_registration && (
                <p className="text-gray-600">Insc. Estadual: {client.state_registration}</p>
              )}
              {client?.address && (
                <p className="text-gray-600">
                  {client.address}
                  {client.number ? `, ${client.number}` : ''}
                  {client.neighborhood ? ` - ${client.neighborhood}` : ''}
                </p>
              )}
              {(client?.city || client?.state) && (
                <p className="text-gray-600">
                  {client.city || 'Rio de Janeiro'} - {client.state || 'RJ'}
                </p>
              )}
              <p className="text-gray-600">
                Contato: {client?.contact_person || 'Comercial'}{' '}
                {client?.phone || client?.whatsapp ? `· ${client.phone || client.whatsapp}` : ''}
              </p>
            </div>
          </div>

          {/* Dados da OS */}
          <div className="border border-gray-200 rounded-lg p-3 bg-gray-50/50">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 mb-1 border-b border-gray-200 pb-1">
              Condições & Prazos da OS
            </div>
            <div className="space-y-0.5">
              {order.ref_proposal_number && (
                <p className="text-gray-700">
                  <span className="font-semibold">Ref. Proposta:</span> {order.ref_proposal_number}
                </p>
              )}
              {order.purchase_order_number && (
                <p className="text-gray-700">
                  <span className="font-semibold">Pedido de Compra:</span>{' '}
                  {order.purchase_order_number}
                </p>
              )}
              <p className="text-gray-700">
                <span className="font-semibold">Prazo de Execução:</span>{' '}
                {order.execution_deadline || order.due_date || 'A combinar'}
              </p>
              {!hidePaymentTerms && (
                <p className="text-gray-700">
                  <span className="font-semibold">Condição de Pagamento:</span>{' '}
                  {order.payment_term || 'À vista'}
                </p>
              )}
              {order.invoice_number && (
                <p className="text-gray-700">
                  <span className="font-semibold">Nota Fiscal:</span> {order.invoice_number} (
                  {order.invoice_type || 'Beneficiamento'})
                </p>
              )}
              <p className="text-gray-700">
                <span className="font-semibold">Responsável:</span>{' '}
                {order.order_responsible || order.responsible || 'MRT Busmar'}
              </p>
              <p className="text-gray-700">
                <span className="font-semibold">Frete:</span>{' '}
                {order.frete === 'CIF'
                  ? 'CIF — Por conta da contratada'
                  : 'FOB — Por conta do contratante (cliente)'}
              </p>
            </div>
          </div>
        </div>

        {/* TABELA DE ITENS */}
        <div className="mb-5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 mb-1.5 flex justify-between items-center">
            <span>Itens e Serviços Discriminados</span>
            <span className="text-gray-500 text-[9px] font-normal font-mono">
              {items.length} {items.length === 1 ? 'item' : 'itens'}
            </span>
          </div>
          <table className="w-full border-collapse border border-gray-300 text-[11px]">
            <thead>
              <tr className="bg-gray-100 text-gray-700 font-semibold border-b border-gray-300 text-left">
                <th className="py-1.5 px-2 border-r border-gray-300 w-10 text-center">Item</th>
                <th className="py-1.5 px-3 border-r border-gray-300">Descrição Técnica</th>
                <th className="py-1.5 px-2 border-r border-gray-300 w-16 text-center">Qtd</th>
                {!hidePrices && (
                  <>
                    <th className="py-1.5 px-2 border-r border-gray-300 w-24 text-right">
                      Valor Unit.
                    </th>
                    <th className="py-1.5 px-2 w-24 text-right">Subtotal</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={hidePrices ? 3 : 5}
                    className="py-4 text-center text-gray-500 italic"
                  >
                    Nenhum item discriminado.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <tr
                    key={idx}
                    className="border-b border-gray-200 odd:bg-white even:bg-gray-50/50"
                  >
                    <td className="py-1.5 px-2 border-r border-gray-200 text-center text-gray-600 font-mono">
                      {idx + 1}
                    </td>
                    <td className="py-1.5 px-3 border-r border-gray-200 font-medium">
                      {item.name}
                    </td>
                    <td className="py-1.5 px-2 border-r border-gray-200 text-center font-mono">
                      {item.quantity}
                    </td>
                    {!hidePrices && (
                      <>
                        <td className="py-1.5 px-2 border-r border-gray-200 text-right font-mono">
                          {item.unitPrice?.toLocaleString('pt-BR', {
                            style: 'currency',
                            currency: 'BRL',
                          })}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono font-bold text-gray-900">
                          {item.subtotal?.toLocaleString('pt-BR', {
                            style: 'currency',
                            currency: 'BRL',
                          })}
                        </td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
            {!hidePrices && (
              <tfoot>
                <tr className="bg-emerald-50/60 font-bold border-t-2 border-emerald-800">
                  <td colSpan={4} className="py-2 px-3 text-right text-emerald-900 uppercase">
                    Valor Total da OS:
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-emerald-900 text-sm">
                    {(order.total || 0).toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                    })}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* PARCELAMENTO / FATURAMENTO (se houver, com valor e com permissão) */}
        {!hidePrices && !hidePaymentTerms && installments.length > 0 && order.payment_term && (
          <div className="mb-5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 mb-1.5">
              Programação de Pagamento & Recibos
            </div>
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-[10px]">
                <thead>
                  <tr className="bg-gray-100 text-gray-600 font-semibold border-b border-gray-200">
                    <th className="py-1 px-3">Parcela</th>
                    <th className="py-1 px-3">Vencimento</th>
                    <th className="py-1 px-3 text-right">Valor</th>
                    <th className="py-1 px-3 text-center">Status</th>
                    <th className="py-1 px-3">Recibo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {installments.map((inst, i) => (
                    <tr key={i} className="even:bg-gray-50/40">
                      <td className="py-1 px-3 font-medium text-gray-800">{inst.label}</td>
                      <td className="py-1 px-3 font-mono text-gray-600">
                        {inst.dueDate
                          ? new Date(inst.dueDate).toLocaleDateString('pt-BR')
                          : 'À vista'}
                      </td>
                      <td className="py-1 px-3 text-right font-mono font-bold text-gray-900">
                        {inst.amount.toLocaleString('pt-BR', {
                          style: 'currency',
                          currency: 'BRL',
                        })}
                      </td>
                      <td className="py-1 px-3 text-center">
                        <span className="px-1.5 py-0.2 rounded text-[9px] bg-gray-100 font-bold">
                          {inst.status}
                        </span>
                      </td>
                      <td className="py-1 px-3 text-gray-700">
                        {installments.length > 1
                          ? `Recibo da Parcela (${inst.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})`
                          : `Recibo Total (${(order.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* OBSERVAÇÕES */}
        {order.notes && (
          <div className="mb-6 border border-gray-200 rounded-lg p-3 bg-gray-50/30">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 mb-1">
              Observações Técnicas e de Produção
            </div>
            <p className="text-gray-700 whitespace-pre-line text-[11px] leading-relaxed">
              {order.notes}
            </p>
          </div>
        )}

        {/* ASSINATURA NEUTRA */}
        <div className="pt-10 mt-8 border-t border-gray-300 text-center">
          <div className="max-w-md mx-auto">
            <div className="border-b-2 border-gray-500 mb-2 h-10 flex items-end justify-center"></div>
            <p className="text-[11px] font-semibold text-gray-700 tracking-wide uppercase">
              Assinatura do Responsável / De Acordo
            </p>
            <p className="text-[9px] text-gray-500 mt-0.5">
              (Documento de Ordem de Serviço válido com assinatura física ou eletrônica)
            </p>
          </div>
        </div>
      </div>
    )
  },
)

OrderPrintView.displayName = 'OrderPrintView'
