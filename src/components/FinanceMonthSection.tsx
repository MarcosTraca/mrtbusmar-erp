import React, { useState } from 'react'
import { Calendar, ChevronDown, ChevronRight, TrendingUp, TrendingDown, Layers } from 'lucide-react'
import { FinanceEntryModel } from '@/services/finance'
import { ServiceOrderModel } from '@/services/serviceOrders'
import { ClientModel } from '@/services/clients'
import { MonthFinancialGroup } from '@/lib/financeGrouping'
import { FinanceEntryRow } from './FinanceEntryRow'
import type { FinanceFeesSettings } from '@/services/financeFees'

export interface MonthSectionProps {
  group: MonthFinancialGroup
  activeTab: 'receivable' | 'payable' | 'all' | 'paid'
  serviceOrders: ServiceOrderModel[]
  clients?: ClientModel[]
  canViewValues: boolean
  canSettleReceivable: boolean
  canSettlePayable: boolean
  canUpdate: boolean
  canDeleteEntries: boolean
  revertingQuotation: boolean
  formatDate: (d?: string) => string
  formatDateTime: (d?: string) => string
  formatBRL: (v: number) => string
  openEditModal: (entry: FinanceEntryModel) => void
  handleQuickMarkAsPaid: (entry: FinanceEntryModel) => void
  handleRevertQuotation: (entry: FinanceEntryModel) => void
  handleOpenReceiptModal: (entry: FinanceEntryModel) => void
  handleDeleteEntryClick: (entry: FinanceEntryModel) => void
  handleOpenFiscalDocsModal?: (clientId?: string | null, entryId?: string | null) => void
  // [0.0.848] Percentuais reais de finance_fees_settings (mesma fonte do recibo)
  feesSettings?: Pick<FinanceFeesSettings, 'multa_percent' | 'juros_percent_month'>
  // [0.0.947] Lançamentos da tela: fonte das NFs distintas dos desmembramentos
  allEntries?: FinanceEntryModel[]
}

export const MonthSection: React.FC<MonthSectionProps> = ({
  group,
  activeTab,
  serviceOrders,
  clients = [],
  canViewValues,
  canSettleReceivable,
  canSettlePayable,
  canUpdate,
  canDeleteEntries,
  revertingQuotation,
  formatDate,
  formatDateTime,
  formatBRL,
  openEditModal,
  handleQuickMarkAsPaid,
  handleRevertQuotation,
  handleOpenReceiptModal,
  handleDeleteEntryClick,
  handleOpenFiscalDocsModal,
  feesSettings,
  allEntries = [],
}) => {
  const [collapsed, setCollapsed] = useState(false)
  const hasEntries = group.entries.length > 0

  return (
    <div className="bg-white dark:bg-[#1A2018] rounded-3xl border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(32,112,160,0.06)] overflow-hidden transition-all">
      {/* Cabeçalho do Mês — Estilo Oficial com Azul #2070A0 e Resumo */}
      <div
        onClick={() => setCollapsed(!collapsed)}
        className="w-full flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 sm:px-6 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] text-white cursor-pointer select-none hover:brightness-105 transition-all"
        role="button"
        tabIndex={0}
        aria-expanded={!collapsed}
      >
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 border border-white/20">
            <Calendar className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-serif italic font-bold text-lg sm:text-xl tracking-wide uppercase text-white">
                {group.displayTitle || group.monthName}
              </h3>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/20 text-white border border-white/30">
                {group.entries.length} {group.entries.length === 1 ? 'LANÇAMENTO' : 'LANÇAMENTOS'}
              </span>
            </div>
            <p className="text-[11px] text-white/80 uppercase font-medium">
              {group.key === 'SEM-DATA'
                ? 'TÍTULOS E LANÇAMENTOS SEM DATA DEFINIDA'
                : `MOVIMENTAÇÃO FINANCEIRA DE ${group.displayTitle || group.monthName}`}
            </p>
          </div>
        </div>

        {/* Resumo financeiro do mês (Subtotais) */}
        <div className="flex items-center gap-3 flex-wrap text-xs">
          {canViewValues && (
            <div className="flex items-center gap-2 sm:gap-3 bg-black/20 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-white/15">
              {(activeTab === 'receivable' || activeTab === 'all' || activeTab === 'paid') && (
                <div className="flex items-center gap-1.5 text-emerald-200">
                  <TrendingUp className="h-3.5 w-3.5 text-emerald-300" />
                  <span className="font-mono font-bold text-xs">
                    REC: {formatBRL(group.totalReceivable)}
                  </span>
                </div>
              )}

              {(activeTab === 'payable' || activeTab === 'all' || activeTab === 'paid') && (
                <div className="flex items-center gap-1.5 text-rose-200">
                  <TrendingDown className="h-3.5 w-3.5 text-rose-300" />
                  <span className="font-mono font-bold text-xs">
                    PAG: {formatBRL(group.totalPayable)}
                  </span>
                </div>
              )}

              {activeTab === 'all' && (
                <div className="flex items-center gap-1.5 text-white border-l border-white/20 pl-2.5">
                  <Layers className="h-3.5 w-3.5 text-cyan-200" />
                  <span
                    className={`font-mono font-bold text-xs ${
                      group.totalBalance >= 0 ? 'text-emerald-200' : 'text-rose-200'
                    }`}
                  >
                    SALDO: {formatBRL(group.totalBalance)}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="h-7 w-7 rounded-lg bg-white/15 flex items-center justify-center shrink-0 border border-white/20 text-white ml-auto md:ml-0">
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </div>
        </div>
      </div>

      {/* Conteúdo da Tabela do Mês */}
      {!collapsed && (
        <>
          {!hasEntries ? (
            <div className="py-6 text-center px-4 text-[#6E7A68] dark:text-[#9AAB96] text-xs uppercase bg-[#FAFBF9] dark:bg-[#161B14]">
              NENHUM LANÇAMENTO REGISTRADO EM {group.displayTitle || group.monthName}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#2070A0] text-white border-b border-[#1B5E86] uppercase text-[11px] font-bold tracking-wider">
                    <th className="py-3 px-6 whitespace-nowrap">TIPO</th>
                    <th className="py-3 px-4">CLIENTE / FORNECEDOR</th>
                    <th className="py-3 px-4 whitespace-nowrap">VENCIMENTO</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">VALOR</th>
                    <th className="py-3 px-4 text-center whitespace-nowrap">RESPONSÁVEL</th>
                    <th className="py-3 px-4 text-center whitespace-nowrap">BAIXA</th>
                    <th className="py-3 px-6 text-right whitespace-nowrap">AÇÕES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F5EE] dark:divide-[#232B20]">
                  {group.entries.map((entry) => (
                    <FinanceEntryRow
                      key={entry.id}
                      entry={entry}
                      serviceOrders={serviceOrders}
                      clients={clients}
                      canViewValues={canViewValues}
                      canSettleReceivable={canSettleReceivable}
                      canSettlePayable={canSettlePayable}
                      canUpdate={canUpdate}
                      canDeleteEntries={canDeleteEntries}
                      revertingQuotation={revertingQuotation}
                      formatDate={formatDate}
                      formatDateTime={formatDateTime}
                      formatBRL={formatBRL}
                      openEditModal={openEditModal}
                      handleQuickMarkAsPaid={handleQuickMarkAsPaid}
                      handleRevertQuotation={handleRevertQuotation}
                      handleOpenReceiptModal={handleOpenReceiptModal}
                      handleDeleteEntryClick={handleDeleteEntryClick}
                      handleOpenFiscalDocsModal={handleOpenFiscalDocsModal}
                      feesSettings={feesSettings}
                      allEntries={allEntries}
                    />
                  ))}
                </tbody>
              </table>

              {/* Subtotal de rodapé do mês */}
              {canViewValues && (
                <div className="p-3 px-6 bg-[#F4F8FA] dark:bg-[#131D28] border-t border-[#DCE8D6] dark:border-[#2C3629] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-bold text-[#2070A0] dark:text-[#64B5F6] uppercase">
                    SUBTOTAL {group.displayTitle || group.monthName} ({group.entries.length}{' '}
                    {group.entries.length === 1 ? 'ITEM' : 'ITENS'})
                  </span>
                  <div className="flex items-center gap-4 flex-wrap font-mono font-bold">
                    {(activeTab === 'receivable' ||
                      activeTab === 'all' ||
                      activeTab === 'paid') && (
                      <span className="text-emerald-700 dark:text-emerald-400">
                        RECEBER: {formatBRL(group.totalReceivable)}
                      </span>
                    )}
                    {(activeTab === 'payable' || activeTab === 'all' || activeTab === 'paid') && (
                      <span className="text-rose-700 dark:text-rose-400">
                        PAGAR: {formatBRL(group.totalPayable)}
                      </span>
                    )}
                    {activeTab === 'all' && (
                      <span
                        className={
                          group.totalBalance >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }
                      >
                        SALDO: {formatBRL(group.totalBalance)}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
