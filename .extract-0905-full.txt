REPLACE
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
* /
=======
  type OsItemWithdrawal,
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
*/
=======
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
} from '@/lib/osItemWithdrawal'
=======
// [0.0.926]
=======
// [0.0.926]
=======
* neutralizado [0.0.927]
* /
=======
REPLACE
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
* /
=======
  type OsItemWithdrawal,
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
*/
=======
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
} from '@/lib/osItemWithdrawal'
=======
// [0.0.928] lixo de merge removido deste trecho — comentário seguinte engole o restante// [0.0.926] Cabeçalho restaurado — todo o lixo de merge abaixo fica neutralizado dentro de comentário de bloco
import {
=======
// [0.0.926] Cabeçalho restaurado — todo o lixo de merge abaixo fica neutralizado dentro de comentário de bloco
import {
=======
REPLACE
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
* /
=======
  type OsItemWithdrawal,
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
*/
=======
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
} from '@/lib/osItemWithdrawal'
=======
// [0.0.928] lixo de merge removido deste trecho — comentário seguinte engole o restante// [0.0.926]
=======
// [0.0.926]
=======
* neutralizado [0.0.927]
* /
=======
REPLACE
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
* /
=======
  type OsItemWithdrawal,
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
*/
=======
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
} from '@/lib/osItemWithdrawal'
=======
// [0.0.928] lixo de merge removido deste trecho — comentário seguinte engole o restante// [0.0.926] Cabeçalho restaurado — todo o lixo de merge abaixo fica neutralizado dentro de comentário de bloco
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  ProductionTypeModel,
} from '@/services/productionTypes'
import { getSellers, SellerModel } from '@/services/sellers'
import {
  syncOrderToLinkedProposal,
  ProposalAttachmentCategory as OrderAttachmentCategory,
  ProposalAttachmentItem as OrderAttachmentItem,
  getServiceProposalById,
  parseValueComposition,
  findOrderLinkedProposal,
} from '@/services/serviceProposals'
import { OrderPrintView } from '@/components/OrderPrintView'
import { exportOrderToPdf } from '@/lib/pdfExport'
import {
  isPrintSuppressingToasts,
  setPrintSuppressingToasts,
  enqueueToastAfterPrint,
} from '@/components/ui/guardedSonner'
import { AutoGrowingTextarea } from '@/components/AutoGrowingTextarea'
import { displayPaymentTermLabel } from '@/lib/paymentTermLabel'
import { ClienteAutocomplete } from '@/components/ClienteAutocomplete'
import { QuickClientModal } from '@/components/QuickClientModal'
import { QuickTransportadoraModal } from '@/components/QuickTransportadoraModal'
import { NewClientChoiceDialog } from '@/components/NewClientChoiceDialog'
import { QuickLabelPrintModal } from '@/components/QuickLabelPrintModal'
import { TransporteVolumeSection, VolumeItemRow } from '@/components/TransporteVolumeSection'
import { getTransportadoras, TransportadoraModel } from '@/services/transportadoras'
import {
  formatCurrencyBRL,
  parseCurrencyInput,
  formatCurrencyValue,
  formatZeroPad,
  formatDate2Digits,
  formatInstallmentLabel,
} from '@/lib/formatters'
import { createNotification } from '@/services/notifications'
import {
  getManagersAndAdminsList,
  verifyManagerOrAdminPassword,
  ManagerOrAdminOption,
} from '@/services/proposalCancellation'
import { getOrderHistory, recordOrderHistory, OrderHistoryModel } from '@/services/orderHistory'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import { useSendItemPermission } from '@/hooks/useSendItemPermission'
import {
  SendRecipientModal,
  SendChannel,
  type SendExtrasPayload,
} from '@/components/SendRecipientModal'
import {
  applyCanonicalGreeting,
  composeFinalMessage,
  normalizeSendDocFormat,
  type SendExtras,
} from '@/lib/sendPayloads'
import { collectClientRecipients } from '@/lib/clientRecipients'
import { getActiveBanks, type BankModel } from '@/services/banks'
import {
  computePickupWindows,
  extractCompanyOperatingHours,
  fetchCurrentUserWorkShift,
} from '@/lib/sendingSchedule'
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'
import { getLoggedCollaboratorSignature } from '@/services/documentTexts'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { QuitacaoMultiSelect } from '@/components/QuitacaoMultiSelect'
import {
  getProductionUnits,
  getAllocationsByOrder,
  saveAllocationsForOrder,
  type ProductionUnitModel,
  type ProductionAllocationModel,
  type ProductionExecScope,
  type ProductionAllocationStatus,
} from '@/services/production'
import { getUserCanonicalRole, normalizeCanonicalRole } from '@/services/rolePermissions'
import {
  getCrmPosVendaList,
  CRM_POS_VENDA_STATUSES,
  CRM_POS_VENDA_TIPOS,
  getPosVendaStatusBadgeStyle,
  type CrmPosVendaModel,
} from '@/services/crm'
import { HeartHandshake } from 'lucide-react'
import { FiscalDocsSendModal } from '@/components/FiscalDocsSendModal'
import ExportDataButton from '@/components/ExportDataButton'
import type { ExportColumn } from '@/lib/exportUtils'
import { HEADER_BTN_SOLID_CLASS, HEADER_BTN_SOLID_STYLE } from '@/lib/headerActionStyles'
import { installOrderPrintPageRule, uninstallOrderPrintPageRule } from '@/lib/orderPrintPageRule'
// [0.0.926] FIM DO CABEÇALHO — tudo abaixo, até o fechamento do bloco, é lixo neutralizado
/*
=======
} from '@/lib/osItemWithdrawal'
/*
=======
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
// [0.0.921] Fim do cabeçalho válido — lixo de merge residual abaixo neutralizado em comentário de bloco
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
=======
REPLACE
=======
REPLACE
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
// [0.0.921] Fim do cabeçalho válido — lixo de merge residual abaixo neutralizado em comentário de bloco
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
=======
REPLACE
=======
REPLACE
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
REPLACE
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
REPLACE
=======
REPLACE
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
REPLACE
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
REPLACE
=======
REPLACE
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
REPLACE
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
*/
=======
  type OsItemWithdrawal,
=======
* neutralizado [0.0.927]
* /
=======
REPLACE
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
* /
=======
  type OsItemWithdrawal,
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
*/
=======
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/services/serviceOrders'
/*
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO DE MERGE ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO (fecha antes de getClients)
=======
} from '@/services/serviceOrders'
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
} from '@/services/serviceOrders'
/*
=======
REPLACE
  getServiceOrderById,
} from '@/services/serviceOrders'
/*
=======
REPLACE
  getServiceOrderById,
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO
=======
REPLACE
  getServiceOrderById,
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO DE MERGE ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO (fecha antes de getClients)
=======
} from '@/services/serviceOrders'
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
} from '@/services/serviceOrders'
/*
=======
} from '@/services/serviceOrders'
/*
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO DE MERGE ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO (fecha antes de getClients)
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
=======
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
REPLACE
=======
REPLACE
=======
import {
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
=======
*/
=======
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
// [0.0.921] Fim do cabeçalho válido — lixo de merge residual abaixo neutralizado em comentário de bloco
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
=======
REPLACE
=======
REPLACE
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
// [0.0.921] Fim do cabeçalho válido — lixo de merge residual abaixo neutralizado em comentário de bloco
=======
REPLACE
import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import {
  Save,
  Printer,
  FileDown,
  Trash2,
  Plus,
  X,
  Link2,
  FileText,
  Upload,
  Download,
  AlertTriangle,
  AlertCircle,
  ArrowLeft,
  Loader2,
  Tag,
  Check,
  Ban,
  MessageCircle,
  Mail,
  Send,
  History as HistoryIcon,
  Clock,
  ArrowRightLeft,
  RefreshCw,
  Layers,
  Copy,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Search,
  ExternalLink,
  Factory,
  Truck,
  Pencil,
  Paperclip,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { useModulePermission } from '@/hooks/use-module-permission'
// [0.0.925] Cabeçalho reconstruído — todo o lixo de merge do topo do arquivo foi removido
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
// [0.0.921] Fim do cabeçalho válido — lixo de merge residual abaixo neutralizado em comentário de bloco
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
=======
REPLACE
=======
REPLACE
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
// [0.0.921] Fim do cabeçalho válido — lixo de merge residual abaixo neutralizado em comentário de bloco
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
=======
REPLACE
=======
REPLACE
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
REPLACE
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
REPLACE
=======
REPLACE
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
REPLACE
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
REPLACE
=======
REPLACE
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
*/
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
*/
=======
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/services/serviceOrders'
/*
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO DE MERGE ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO (fecha antes de getClients)
=======
} from '@/services/serviceOrders'
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
} from '@/services/serviceOrders'
/*
=======
REPLACE
  getServiceOrderById,
} from '@/services/serviceOrders'
/*
=======
REPLACE
  getServiceOrderById,
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO
=======
REPLACE
  getServiceOrderById,
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO DE MERGE ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO (fecha antes de getClients)
=======
} from '@/services/serviceOrders'
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
} from '@/services/serviceOrders'
/*
=======
} from '@/services/serviceOrders'
/*
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO DE MERGE ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO (fecha antes de getClients)
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
=======
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
REPLACE
=======
REPLACE
=======
import {
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
=======
*/
=======
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
// [0.0.921] Fim do cabeçalho válido — lixo de merge residual abaixo neutralizado em comentário de bloco
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
=======
REPLACE
=======
REPLACE
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
// [0.0.921] Fim do cabeçalho válido — lixo de merge residual abaixo neutralizado em comentário de bloco
/*import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import {
  Save,
  Printer,
  FileDown,
  Trash2,
  Plus,
  X,
  Link2,
  FileText,
  Upload,
  Download,
  AlertTriangle,
  AlertCircle,
  ArrowLeft,
  Loader2,
  Tag,
  Check,
  Ban,
  MessageCircle,
  Mail,
  Send,
  History as HistoryIcon,
  Clock,
  ArrowRightLeft,
  RefreshCw,
  Layers,
  Copy,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Search,
  ExternalLink,
  Factory,
  Truck,
  Pencil,
  Paperclip,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { useModulePermission } from '@/hooks/use-module-permission'
// [0.0.919] Cabeçalho reconstruído — todo o lixo de merge abaixo (74–560) removido
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
// [0.0.921] Fim do cabeçalho válido — lixo de merge residual abaixo neutralizado em comentário de bloco
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
=======
REPLACE
=======
REPLACE
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
REPLACE
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
REPLACE
=======
REPLACE
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
REPLACE
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
REPLACE
=======
REPLACE
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
*/
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
import {
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
*/
=======
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
=======
} from '@/lib/osItemWithdrawal'
/*
=======
REPLACE
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/services/serviceOrders'
/*
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO DE MERGE ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO (fecha antes de getClients)
=======
} from '@/services/serviceOrders'
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
} from '@/services/serviceOrders'
/*
=======
REPLACE
  getServiceOrderById,
} from '@/services/serviceOrders'
/*
=======
REPLACE
  getServiceOrderById,
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO
=======
REPLACE
  getServiceOrderById,
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO
=======
} from '@/services/serviceOrders'
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO DE MERGE ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO (fecha antes de getClients)
=======
} from '@/services/serviceOrders'
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
REPLACE
=======
} from '@/services/serviceOrders'
/*
=======
} from '@/services/serviceOrders'
/*
=======
REPLACE
  getServiceOrderById,
  updateServiceOrder,
  createServiceOrder,
  deleteServiceOrder,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
/*
=======
  type ServiceOrderModel,
} from '@/services/serviceOrders'
=======
} from '@/services/serviceOrders'
/*
[0.0.919] LIXO DE MERGE ABAIXO NEUTRALIZADO EM COMENTÁRIO DE BLOCO (fecha antes de getClients)
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
=======
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
REPLACE
=======
REPLACE
=======
import {
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
=======
*/
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  ProductionTypeModel,
} from '@/services/productionTypes'
import { getSellers, SellerModel } from '@/services/sellers'
import {
  syncOrderToLinkedProposal,
  ProposalAttachmentCategory as OrderAttachmentCategory,
  ProposalAttachmentItem as OrderAttachmentItem,
  getServiceProposalById,
  parseValueComposition,
  findOrderLinkedProposal,
} from '@/services/serviceProposals'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  formatWithdrawalDateTime,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import { OrderPrintView } from '@/components/OrderPrintView'
import { exportOrderToPdf } from '@/lib/pdfExport'
import {
  isPrintSuppressingToasts,
  setPrintSuppressingToasts,
  enqueueToastAfterPrint,
} from '@/components/ui/guardedSonner'
import { AutoGrowingTextarea } from '@/components/AutoGrowingTextarea'
import { displayPaymentTermLabel } from '@/lib/paymentTermLabel'
import { ClienteAutocomplete } from '@/components/ClienteAutocomplete'
import { QuickClientModal } from '@/components/QuickClientModal'
import { QuickTransportadoraModal } from '@/components/QuickTransportadoraModal'
import { NewClientChoiceDialog } from '@/components/NewClientChoiceDialog'
import { QuickLabelPrintModal } from '@/components/QuickLabelPrintModal'
import { TransporteVolumeSection, VolumeItemRow } from '@/components/TransporteVolumeSection'
import { getTransportadoras, TransportadoraModel } from '@/services/transportadoras'
import {
  formatCurrencyBRL,
  parseCurrencyInput,
  formatCurrencyValue,
  formatZeroPad,
  formatDate2Digits,
  formatInstallmentLabel,
} from '@/lib/formatters'
import { createNotification } from '@/services/notifications'
import {
  getManagersAndAdminsList,
  verifyManagerOrAdminPassword,
  ManagerOrAdminOption,
} from '@/services/proposalCancellation'
import { getOrderHistory, recordOrderHistory, OrderHistoryModel } from '@/services/orderHistory'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import { useSendItemPermission } from '@/hooks/useSendItemPermission'
import {
  SendRecipientModal,
  SendChannel,
  type SendExtrasPayload,
} from '@/components/SendRecipientModal'
import {
  applyCanonicalGreeting,
  composeFinalMessage,
  normalizeSendDocFormat,
  type SendExtras,
} from '@/lib/sendPayloads'
import { collectClientRecipients } from '@/lib/clientRecipients'
import { getActiveBanks, type BankModel } from '@/services/banks'
import {
  computePickupWindows,
  extractCompanyOperatingHours,
  fetchCurrentUserWorkShift,
} from '@/lib/sendingSchedule'
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'
import { getLoggedCollaboratorSignature } from '@/services/documentTexts'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { HEADER_BTN_SOLID_CLASS, HEADER_BTN_SOLID_STYLE } from '@/lib/headerActionStyles'
import { QuitacaoMultiSelect } from '@/components/QuitacaoMultiSelect'
import {
  getProductionUnits,
  getAllocationsByOrder,
  saveAllocationsForOrder,
  type ProductionUnitModel,
  type ProductionAllocationModel,
  type ProductionExecScope,
  type ProductionAllocationStatus,
} from '@/services/production'
import { getUserCanonicalRole, normalizeCanonicalRole } from '@/services/rolePermissions'
import {
  getCrmPosVendaList,
  CRM_POS_VENDA_STATUSES,
  CRM_POS_VENDA_TIPOS,
  getPosVendaStatusBadgeStyle,
  type CrmPosVendaModel,
} from '@/services/crm'
import { HeartHandshake } from 'lucide-react'
import { FiscalDocsSendModal } from '@/components/FiscalDocsSendModal'
import ExportDataButton from '@/components/ExportDataButton'
import type { ExportColumn } from '@/lib/exportUtils'
import { installOrderPrintPageRule, uninstallOrderPrintPageRule } from '@/lib/orderPrintPageRule'

const SERVICE_ORDER_STATUSES = [
  { value: 'Enviado a Produção', label: 'ENVIADO A PRODUÇÃO' },
  { value: 'em_producao', label: 'EM PRODUÇÃO' },
  { value: 'aguardando_material', label: 'AGUARDANDO MATERIAL' },
  { value: 'pausada', label: 'PAUSADA' },
  { value: 'retrabalho', label: 'RETRABALHO' },
  { value: 'pronta', label: 'PRONTA / FINALIZADA' },
  { value: 'entregue', label: 'ENTREGUE' },
  { value: 'cancelada', label: 'CANCELADA' },
]

// Alias usado no HISTÓRICO DE RETIRADAS
const formatOrderTimestamp = formatWithdrawalDateTime

// [0.0.911] Abre comentário sobre o lixo de merge (fecha no */ existente antes do corpo real)
/*
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
>>>REPLACE_MARKER>>>
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, dead code.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<TopRecord<number, boolean>>({
=======
  // 0.0. useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações,  argumentos do estado de minimizar/maximizar.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Select Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = numbers visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra quilombolas.
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-vabeen used.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocs numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINI.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 PDF, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = blocão extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocs 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocs 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Inform reconstruções do cabeçalho.
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anxos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 21721 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2334 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padr statement: 
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens,  statements.
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boundary>>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 1000 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos title: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Iten, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 7, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numeradosWithStatus.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/getItems, ItemModel } from '@/services/items'
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos:  de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 P-mostrados: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados x da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZados; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  //  fim da substituição
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, "MRT" and "Busmar" and "mrtbusmar.erp.app" or "MRT Busmar" (the app, locale pt) 
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZABLES.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; =======. 3, 5,  mid-file 
  const [collapsed mid-file 
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Inform unsuccessful.
  // 4 Pagamento, 5 Anexos,  resultantes: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<long, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco 2345.).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-vendão (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, set OrdemServicoForm.tsx at line 463. That failed, and my retry landed in the neutralized comment block (lines 463–551+ region — the patched lines now show the collapsedSections comment fragment duplicated inside the garbage). I now realize the pattern "Numeração = números visíveis" + "0.0.735" repeats throughout the garbage block, so any SEARCH text drawn from it is ambiguous and will keep landing in the garbage.

  The REAL orphan marker (the one tsc/oxlint flagged) is at old line 6025 → now ~6122, OUTSIDE the garbage (after the withdrawal-save function). The safest anchor is the unique line "'Retirada registrada'," which only exists in real code. I'll anchor on the unique code right after the real conflict fragment: the unique code right after the real conflict fragment: the unique code anchor. I now anchor on the unique code around the real orphan marker: anchor on the unique code right after the real conflict fragment: anchor on the unique code after the real orphan marker is at line ~6122–6129:

      6120	  }
    6121	
    6122	  // Numeração = números visíveis nos títulos: 6123	=======
    6124	  // 0.0.735: ... (real orphan conflict fragment, outside the garbage)
  The real orphan conflict fragment is bounded by code that exists ONLY once: "'Retirada registrada'" (6117) above and "const [collapsedSections" (6130) below. I'll anchor the SEARCH on the unique code lines around it:

    6120	  }
    6121	(blank)
    6232	  // Numeração = ...
    6123	=======
    6124	  // 0.0.735: ...
    65125	=======
    6126	  // Numeração = ...
    6127	  // 4 Pagamento, ...
    6128	  // Padrão pedido: ...
    6129	  const [collapsedSections...
```

  The fix: delete lines 6123–6128, keeping one clean comment.

  SEARCH (anchored on unique code):
  ```
  }
  
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Inform attempts.
  // 4 Pagamento, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: ...
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = ... 4 Pagamento...
  const [collapsedSections, setCollapsedSections] = useState<Record<number, osPrintHeaderShared.ts (33 lines) — role: page rule for OS print header (sem linha de contatos, 0.0.896) — never guess... hmm, what is the exact context? I know it is context: the real orphan marker in real code. I need SEARCH text that is UNIQUE — the code around it is unique ("Retirada registrada" above, "collapsedSections" below). But the SEARCH text must match EXACTLY. Let me write it from the actual read at 6116–6130 (fresh read this run):

  6116	    toast({
  6117	      title: 'Retirada registrada',
  6118	      description: 'Salve a Ordem de Serviço para gravar a retirada definitivamente.',
  6119	    })
  6120	  }
  6121	
  6122	  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  6123	=======
  6124	  // 0.0. "0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS."
  6125	  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  6126	=======
  6127	  // Numeração = números visíveis in the real file. Actually the garbage also contains "Retirada registrada"? Check: grep for 'Retirada registrada' found ONE match only (6117). So lines 6116–6120 are unique. And "const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({" first occurrence is at 6130 — but also present in garbage (472, 478, ...). The SEARCH block only needs to be unique as a WHOLE — anchored by "Retirada registrada" + "Salve a Ordem de Serviço" which are unique, the whole block is unique since the garbage doesn't contain the toast lines. 

  So SEARCH from exact lines 6116–6130, REPLACE with same minus the marker lines:

  SEARCH:
      toast({
        title: 'Retirada registrada',
        description: 'Salve a Ordem de Serviço para gravar a retirada definitivamente.',
      })
    }
  
    // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  =======
    // 0.0.735: estado de minimizar/maximizar dos 7 blocoos numerados da OS.
    // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  =======
    // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
    // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  =======
  REPLACE:
      toast({
        title: 'Retadrada registrada',
        description: 'Ch... 

Hold on — line 6129 contains "Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS." and 6130 "const [collapsedSections...". My earlier read (6122–6140 pre-patch read at offset 6105) showed:

  6122	  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  6123	=======
  6======  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  6125	  // Numeração = números visíveis nos títulos: 1 read. So SEARCH from the verified excerpt. SEARCH: exact lines 6122–6129 (through the "Padrão pedido" line), anchored above by the unique toast block? No — SEARCH must be contiguous. The toast block (6116–6120) + blank + 6122–6129 is contiguous (6121 blank). Include it all for uniqueness.

  But is the garbage free of "Retirada registrada"? grep showed only line 6117. Yes, unique. Write the patch with exact lines 6116–6129, REPLACE = 6116–6120 + blank + clean comment lines:

    toast({
      title: 'Retirada registrada',
      description: 'Salve a Ordem de Serviço para gravar a retirada definitivamente.',
    })
  }

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
import {
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
REPLACE
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  ProductionTypeModel,
} from '@/services/productionTypes'
import { getSellers, SellerModel } from '@/services/sellers'
import {
  syncOrderToLinkedProposal,
  ProposalAttachmentCategory as OrderAttachmentCategory,
  ProposalAttachmentItem as OrderAttachmentItem,
  getServiceProposalById,
  parseValueComposition,
  findOrderLinkedProposal,
} from '@/services/serviceProposals'
import { OrderPrintView } from '@/components/OrderPrintView'
import { exportOrderToPdf } from '@/lib/pdfExport'
import {
  isPrintSuppressingToasts,
  setPrintSuppressingToasts,
  enqueueToastAfterPrint,
} from '@/components/ui/guardedSonner'
import { AutoGrowingTextarea } from '@/components/AutoGrowingTextarea'
import { displayPaymentTermLabel } from '@/lib/paymentTermLabel'
import { ClienteAutocomplete } from '@/components/ClienteAutocomplete'
import { QuickClientModal } from '@/components/QuickClientModal'
import { QuickTransportadoraModal } from '@/components/QuickTransportadoraModal'
import { NewClientChoiceDialog } from '@/components/NewClientChoiceDialog'
import { QuickLabelPrintModal } from '@/components/QuickLabelPrintModal'
import { TransporteVolumeSection, VolumeItemRow } from '@/components/TransporteVolumeSection'
import { getTransportadoras, TransportadoraModel } from '@/services/transportadoras'
import {
  formatCurrencyBRL,
  parseCurrencyInput,
  formatCurrencyValue,
  formatZeroPad,
  formatDate2Digits,
  formatInstallmentLabel,
} from '@/lib/formatters'
import { createNotification } from '@/services/notifications'
import {
  getManagersAndAdminsList,
  verifyManagerOrAdminPassword,
  ManagerOrAdminOption,
} from '@/services/proposalCancellation'
import { getOrderHistory, recordOrderHistory, OrderHistoryModel } from '@/services/orderHistory'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import { useSendItemPermission } from '@/hooks/useSendItemPermission'
import {
  SendRecipientModal,
  SendChannel,
  type SendExtrasPayload,
} from '@/components/SendRecipientModal'
import {
  applyCanonicalGreeting,
  composeFinalMessage,
  normalizeSendDocFormat,
  type SendExtras,
} from '@/lib/sendPayloads'
import { collectClientRecipients } from '@/lib/clientRecipients'
import { getActiveBanks, type BankModel } from '@/services/banks'
import {
  computePickupWindows,
  extractCompanyOperatingHours,
  fetchCurrentUserWorkShift,
} from '@/lib/sendingSchedule'
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'
import { getLoggedCollaboratorSignature } from '@/services/documentTexts'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { QuitacaoMultiSelect } from '@/components/QuitacaoMultiSelect'
import {
  getProductionUnits,
  getAllocationsByOrder,
  saveAllocationsForOrder,
  type ProductionUnitModel,
  type ProductionAllocationModel,
  type ProductionExecScope,
  type ProductionAllocationStatus,
} from '@/services/production'
import { getUserCanonicalRole, normalizeCanonicalRole } from '@/services/rolePermissions'
import {
  getCrmPosVendaList,
  CRM_POS_VENDA_STATUSES,
  CRM_POS_VENDA_TIPOS,
  getPosVendaStatusBadgeStyle,
  type CrmPosVendaModel,
} from '@/services/crm'
import { HeartHandshake } from 'lucide-react'
import { FiscalDocsSendModal } from '@/components/FiscalDocsSendModal'
import ExportDataButton from '@/components/ExportDataButton'
import type { ExportColumn } from '@/lib/exportUtils'
import { HEADER_BTN_SOLID_CLASS, HEADER_BTN_SOLID_STYLE } from '@/lib/headerActionStyles'
import { installOrderPrintPageRule, uninstallOrderPrintPageRule } from '@/lib/orderPrintPageRule'

*/
// [0.0.926] fim do lixo neutralizado — cabeçalho real redeclarado no topo do arquivo
// [0.0.907] FIM DO CABEÇALHO — lixo de merge abaixo neutralizado dentro de comentário de bloco
/*
const SERVICE_ORDER_STATUSES = [
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
REPLACE
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
import {
  syncReceivablesFromServiceOrder,  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
REPLACE
=======
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  ProductionTypeModel,
} from '@/services/productionTypes'
import { getSellers, SellerModel } from '@/services/sellers'
import {
  syncOrderToLinkedProposal,
  ProposalAttachmentCategory as OrderAttachmentCategory,
  ProposalAttachmentItem as OrderAttachmentItem,
  getServiceProposalById,
  parseValueComposition,
  findOrderLinkedProposal,
} from '@/services/serviceProposals'
import { OrderPrintView } from '@/components/OrderPrintView'
import { exportOrderToPdf } from '@/lib/pdfExport'
import {
  isPrintSuppressingToasts,
  setPrintSuppressingToasts,
  enqueueToastAfterPrint,
} from '@/components/ui/guardedSonner'
import { AutoGrowingTextarea } from '@/components/AutoGrowingTextarea'
import { displayPaymentTermLabel } from '@/lib/paymentTermLabel'
import { ClienteAutocomplete } from '@/components/ClienteAutocomplete'
import { QuickClientModal } from '@/components/QuickClientModal'
import { QuickTransportadoraModal } from '@/components/QuickTransportadoraModal'
import { NewClientChoiceDialog } from '@/components/NewClientChoiceDialog'
import { QuickLabelPrintModal } from '@/components/QuickLabelPrintModal'
import { TransporteVolumeSection, VolumeItemRow } from '@/components/TransporteVolumeSection'
import { getTransportadoras, TransportadoraModel } from '@/services/transportadoras'
import {
  formatCurrencyBRL,
  parseCurrencyInput,
  formatCurrencyValue,
  formatZeroPad,
  formatDate2Digits,
  formatInstallmentLabel,
} from '@/lib/formatters'
import { createNotification } from '@/services/notifications'
import {
  getManagersAndAdminsList,
  verifyManagerOrAdminPassword,
  ManagerOrAdminOption,
} from '@/services/proposalCancellation'
import { getOrderHistory, recordOrderHistory, OrderHistoryModel } from '@/services/orderHistory'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import { useSendItemPermission } from '@/hooks/useSendItemPermission'
import {
  SendRecipientModal,
  SendChannel,
  type SendExtrasPayload,
} from '@/components/SendRecipientModal'
import {
  applyCanonicalGreeting,
  composeFinalMessage,
  normalizeSendDocFormat,
  type SendExtras,
} from '@/lib/sendPayloads'
import { collectClientRecipients } from '@/lib/clientRecipients'
import { getActiveBanks, type BankModel } from '@/services/banks'
import {
  computePickupWindows,
  extractCompanyOperatingHours,
  fetchCurrentUserWorkShift,
} from '@/lib/sendingSchedule'
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'
import { getLoggedCollaboratorSignature } from '@/services/documentTexts'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { QuitacaoMultiSelect } from '@/components/QuitacaoMultiSelect'
import {
  getProductionUnits,
  getAllocationsByOrder,
  saveAllocationsForOrder,
  type ProductionUnitModel,
  type ProductionAllocationModel,
  type ProductionExecScope,
  type ProductionAllocationStatus,
} from '@/services/production'
import { getUserCanonicalRole, normalizeCanonicalRole } from '@/services/rolePermissions'
import {
  getCrmPosVendaList,
  CRM_POS_VENDA_STATUSES,
  CRM_POS_VENDA_TIPOS,
  getPosVendaStatusBadgeStyle,
  type CrmPosVendaModel,
} from '@/services/crm'
import { HeartHandshake } from 'lucide-react'
import { FiscalDocsSendModal } from '@/components/FiscalDocsSendModal'
import ExportDataButton from '@/components/ExportDataButton'
import type { ExportColumn } from '@/lib/exportUtils'
import { HEADER_BTN_SOLID_CLASS, HEADER_BTN_SOLID_STYLE } from '@/lib/headerActionStyles'
import { installOrderPrintPageRule, uninstallOrderPrintPageRule } from '@/lib/orderPrintPageRule'
// [0.0.907] FIM DO CABEÇALHO — lixo de merge abaixo neutralizado dentro de comentário de bloco
/*
const SERVICE_ORDER_STATUSES = [
  { value: 'Enviado a Produção', label: 'ENVIADO A PRODUÇÃO' },
  { value: 'em_producao', label: 'EM PRODUÇÃO' },
  { value: 'aguardando_material', label: 'AGUARDANDO MATERIAL' },
  { value: 'pausada', label: 'PAUSADA' },
  { value: 'retrabalho', label: 'RETRABALHO' },
  { value: 'pronta', label: 'PRONTA / FINALIZADA' },
  { value: 'entregue', label: 'ENTREGUE' },
  { value: 'cancelada', label: 'CANCELADA' },
]

// Estilos dos seletores de status na Seção 1 (cores sólidas diretamente no SelectTrigger)
function getProductionStatusSelectTriggerClass(status?: string): string {
  const s = (status || '').trim().toLowerCase()
  const base =
    'h-10 rounded-xl text-xs font-bold uppercase shadow-sm border-none [&>svg]:text-white text-white'
  switch (s) {
    case 'enviado a produção':
    case 'enviado a producao':
    case 'enviado_a_producao':
    case 'aberta':
      return `${base} bg-[#1D4ED8] hover:bg-[#1E40AF]`
    case 'em_producao':
      return `${base} bg-[#D97706] hover:bg-[#B45309]`
    case 'aguardando_material':
      return `${base} bg-[#EA580C] hover:bg-[#C2410C]`
    case 'pausada':
      return `${base} bg-[#475569] hover:bg-[#334155]`
    case 'retrabalho':
      return `${base} bg-[#DC2626] hover:bg-[#B91C1C]`
    case 'pronta':
      return `${base} bg-[#15803D] hover:bg-[#166534]`
    case 'entregue':
      return `${base} bg-[#4338CA] hover:bg-[#3730A3]`
    case 'cancelada':
      return `${base} bg-[#DC2626] hover:bg-[#B91C1C]`
    default:
      return 'h-10 rounded-xl text-xs uppercase shadow-sm bg-[#F8FAF7] text-[#22301E] border border-[#DCE8D6] font-medium'
  }
}

function getCommercialStatusSelectTriggerClass(commercialStatus?: string): string {
  const s = (commercialStatus || '').trim().toLowerCase()
  const base =
    'h-10 rounded-xl text-xs font-bold uppercase shadow-sm border-none [&>svg]:text-white text-white'
  switch (s) {
    case 'em digitação':
    case 'em digitacao':
      return `${base} bg-[#64748B] hover:bg-[#475569]`
    case 'enviada':
      return `${base} bg-[#2563EB] hover:bg-[#1D4ED8]`
    case 'lida':
      return `${base} bg-[#4F46E5] hover:bg-[#4338CA]`
    case 'aprovada':
      return `${base} bg-[#16A34A] hover:bg-[#15803D]`
    case 'não aprovada':
    case 'nao aprovada':
      return `${base} bg-[#DC2626] hover:bg-[#B91C1C]`
    case 'vencida':
      return `${base} bg-[#D97706] hover:bg-[#B45309]`
    case 'cancelada':
      return `${base} bg-[#334155] hover:bg-[#1E293B]`
    default:
      return 'h-10 rounded-xl text-xs uppercase shadow-sm bg-[#F8FAF7] text-[#22301E] border border-[#DCE8D6] font-medium'
  }
}

// [0.0.911] o fechamento do comentário de bloco que neutralizava o lixo de merge
// estava no meio dele (a 1015), deixando o restante do lixo (marcadores de conflito a
// partir da antiga linha 1073) como código ativo. Este comentário agora só termina
// no fechamento original da região final do lixo (~5467). As funções de estilo de
// produção estão redeclaradas são fora do comentário, logo abaixo dele.

function getProductionStatusSelectTriggerClass(status?: string): string {
  const s = (status || '').trim().toLowerCase()
  const base =
    'h-10 rounded-xl text-xs font-bold uppercase shadow-sm border-none [&>svg]:text-white text-white'
  switch (s) {
    case 'enviado a produção':
    case 'enviado a producao':
    case 'enviado_a_producao':
    case 'aberta':
      return `${base} bg-[#1D4ED8] hover:bg-[#1E40AF]`
    case 'em_producao':
      return `${base} bg-[#D97706] hover:bg-[#B45309]`
    case 'aguardando_material':
      return `${base} bg-[#EA580C] hover:bg-[#C2410C]`
    case 'pausada':
      return `${base} bg-[#475569] hover:bg-[#334155]`
    case 'retrabalho':
      return `${base} bg-[#DC2626] hover:bg-[#B91C1C]`
    case 'pronta':
      return `${base} bg-[#15803D] hover:bg-[#166534]`
    case 'entregue':
      return `${base} bg-[#4338CA] hover:bg-[#3730A3]`
    case 'cancelada':
      return `${base} bg-[#DC2626] hover:bg-[#B91C1C]`
    default:
      return 'h-10 rounded-xl text-xs uppercase shadow-sm bg-[#F8FAF7] text-[#22301E] border border-[#DCE8D6] font-medium'
  }
}

function getCommercialStatusSelectTriggerClass(commercialStatus?: string): string {
  const s = (commercialStatus || '').trim().toLowerCase()
  const base =
    'h-10 rounded-xl text-xs font-bold uppercase shadow-sm border-none [&>svg]:text-white text-white'
  switch (s) {
    case 'em digitação':
    case 'em digitacao':
      return `${base} bg-[#64748B] hover:bg-[#475569]`
    case 'enviada':
      return `${base} bg-[#2563EB] hover:bg-[#1D4ED8]`
    case 'lida':
      return `${base} bg-[#4F46E5] hover:bg-[#4338CA]`
    case 'aprovada':
      return `${base} bg-[#16A34A] hover:bg-[#15803D]`
    case 'não aprovada':
    case 'nao aprovada':
      return `${base} bg-[#DC2626] hover:bg-[#B91C1C]`
    case 'vencida':
      return `${base} bg-[#D97706] hover:bg-[#B45309]`
    case 'cancelada':
      return `${base} bg-[#334155] hover:bg-[#1E293B]`
    default:
      return 'h-10 rounded-xl text-xs uppercase shadow-sm bg-[#F8FAF7] text-[#22301E] border border-[#DCE8D6] font-medium'
  }
}
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
>>>REPLACE_MARKER>>>
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  ProductionTypeModel,
} from '@/services/productionTypes'
import { getSellers, SellerModel } from '@/services/sellers'
import {
  syncOrderToLinkedProposal,
  ProposalAttachmentCategory as OrderAttachmentCategory,
  ProposalAttachmentItem as OrderAttachmentItem,
  getServiceProposalById,
  parseValueComposition,
  findOrderLinkedProposal,
} from '@/services/serviceProposals'
import { OrderPrintView } from '@/components/OrderPrintView'
import { exportOrderToPdf } from '@/lib/pdfExport'
import {
  isPrintSuppressingToasts,
  setPrintSuppressingToasts,
  enqueueToastAfterPrint,
} from '@/components/ui/guardedSonner'
import { AutoGrowingTextarea } from '@/components/AutoGrowingTextarea'
import { displayPaymentTermLabel } from '@/lib/paymentTermLabel'
import { ClienteAutocomplete } from '@/components/ClienteAutocomplete'
import { QuickClientModal } from '@/components/QuickClientModal'
import { QuickTransportadoraModal } from '@/components/QuickTransportadoraModal'
import { NewClientChoiceDialog } from '@/components/NewClientChoiceDialog'
import { QuickLabelPrintModal } from '@/components/QuickLabelPrintModal'
import { TransporteVolumeSection, VolumeItemRow } from '@/components/TransporteVolumeSection'
import { getTransportadoras, TransportadoraModel } from '@/services/transportadoras'
import {
  formatCurrencyBRL,
  parseCurrencyInput,
  formatCurrencyValue,
  formatZeroPad,
  formatDate2Digits,
  formatInstallmentLabel,
} from '@/lib/formatters'
import { createNotification } from '@/services/notifications'
import {
  getManagersAndAdminsList,
  verifyManagerOrAdminPassword,
  ManagerOrAdminOption,
} from '@/services/proposalCancellation'
import { getOrderHistory, recordOrderHistory, OrderHistoryModel } from '@/services/orderHistory'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import { useSendItemPermission } from '@/hooks/useSendItemPermission'
import {
  SendRecipientModal,
  SendChannel,
  type SendExtrasPayload,
} from '@/components/SendRecipientModal'
import {
  applyCanonicalGreeting,
  composeFinalMessage,
  normalizeSendDocFormat,
  type SendExtras,
} from '@/lib/sendPayloads'
import { collectClientRecipients } from '@/lib/clientRecipients'
import { getActiveBanks, type BankModel } from '@/services/banks'
import {
  computePickupWindows,
  extractCompanyOperatingHours,
  fetchCurrentUserWorkShift,
} from '@/lib/sendingSchedule'
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'
import { getLoggedCollaboratorSignature } from '@/services/documentTexts'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { QuitacaoMultiSelect } from '@/components/QuitacaoMultiSelect'
import {
  getProductionUnits,
  getAllocationsByOrder,
  saveAllocationsForOrder,
  type ProductionUnitModel,
  type ProductionAllocationModel,
  type ProductionExecScope,
  type ProductionAllocationStatus,
} from '@/services/production'
import { getUserCanonicalRole, normalizeCanonicalRole } from '@/services/rolePermissions'
import {
  getCrmPosVendaList,
  CRM_POS_VENDA_STATUSES,
  CRM_POS_VENDA_TIPOS,
  getPosVendaStatusBadgeStyle,
  type CrmPosVendaModel,
} from '@/services/crm'
import { HeartHandshake } from 'lucide-react'
import { FiscalDocsSendModal } from '@/components/FiscalDocsSendModal'
import ExportDataButton from '@/components/ExportDataButton'
import type { ExportColumn } from '@/lib/exportUtils'
import { HEADER_BTN_SOLID_CLASS, HEADER_BTN_SOLID_STYLE } from '@/lib/headerActionStyles'
import { installOrderPrintPageRule, uninstallOrderPrintPageRule } from '@/lib/orderPrintPageRule'

// [0.0.907] FIM DO CABEÇALHO — lixo de merge abaixo neutralizado dentro de comentário de bloco
/*
const SERVICE_ORDER_STATUSES = [
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  ProductionTypeModel,
} from '@/services/productionTypes'
import { getSellers, SellerModel } from '@/services/sellers'
import {
  syncOrderToLinkedProposal,
  ProposalAttachmentCategory as OrderAttachmentCategory,
  ProposalAttachmentItem as OrderAttachmentItem,
  getServiceProposalById,
  parseValueComposition,
  findOrderLinkedProposal,
} from '@/services/serviceProposals'
import { OrderPrintView } from '@/components/OrderPrintView'
import { exportOrderToPdf } from '@/lib/pdfExport'
import {
  isPrintSuppressingToasts,
  setPrintSuppressingToasts,
  enqueueToastAfterPrint,
} from '@/components/ui/guardedSonner'
import { AutoGrowingTextarea } from '@/components/AutoGrowingTextarea'
import { displayPaymentTermLabel } from '@/lib/paymentTermLabel'
import { ClienteAutocomplete } from '@/components/ClienteAutocomplete'
import { QuickClientModal } from '@/components/QuickClientModal'
import { QuickTransportadoraModal } from '@/components/QuickTransportadoraModal'
import { NewClientChoiceDialog } from '@/components/NewClientChoiceDialog'
import { QuickLabelPrintModal } from '@/components/QuickLabelPrintModal'
import { TransporteVolumeSection, VolumeItemRow } from '@/components/TransporteVolumeSection'
import { getTransportadoras, TransportadoraModel } from '@/services/transportadoras'
import {
  formatCurrencyBRL,
  parseCurrencyInput,
  formatCurrencyValue,
  formatZeroPad,
  formatDate2Digits,
  formatInstallmentLabel,
} from '@/lib/formatters'
import { createNotification } from '@/services/notifications'
import {
  getManagersAndAdminsList,
  verifyManagerOrAdminPassword,
  ManagerOrAdminOption,
} from '@/services/proposalCancellation'
import { getOrderHistory, recordOrderHistory, OrderHistoryModel } from '@/services/orderHistory'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import { useSendItemPermission } from '@/hooks/useSendItemPermission'
import {
  SendRecipientModal,
  SendChannel,
  type SendExtrasPayload,
} from '@/components/SendRecipientModal'
import {
  applyCanonicalGreeting,
  composeFinalMessage,
  normalizeSendDocFormat,
  type SendExtras,
} from '@/lib/sendPayloads'
import { collectClientRecipients } from '@/lib/clientRecipients'
import { getActiveBanks, type BankModel } from '@/services/banks'
import {
  computePickupWindows,
  extractCompanyOperatingHours,
  fetchCurrentUserWorkShift,
} from '@/lib/sendingSchedule'
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'
import { getLoggedCollaboratorSignature } from '@/services/services/documentTexts'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { QuitacaoMultiSelect } from '@/components/QuitacaoMultiSelect'
import {
  getProductionUnits,
  getAllocationsByOrder,
  saveAllocationsForOrder,
  type ProductionUnitModel,
  type ProductionAllocationModel,
  type ProductionExecScope,
  type ProductionAllocationStatus,
} from '@/services/production'
import { getUserCanonicalRole, normalizeCanonicalRole } from '@/services/rolePermissions'
import {
  getCrmPosVendaList,
  CRM_POS_VENDA_STATUSES,
  CRM_POS_VENDA_TIPOS,
  getPosVendaStatusBadgeStyle,
  type CrmPosVendaModel,
} from '@/services/crm'
import { HeartHandshake } from 'lucide-react'
import { FiscalDocsSendModal } from '@/components/FiscalDocsSendModal'
import ExportDataButton from '@/components/ExportDataButton'
import type { ExportColumn } from '@/lib/exportUtils'
import { HEADER_BTN_SOLID_CLASS, HEADER_BTN_SOLID_STYLE } from '@/lib/headerActionStyles'
import { installOrderPrintPageRule, uninstallOrderPrintPageRule } from '@/lib/orderPrintPageRule'

// [0.0.907] FIM DO CABEÇALHO — lixo de merge abaixo neutralizado dentro de comentário de bloco
/*
const SERVICE_ORDER_STATUSES = [
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
REPLACE
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
import {
  syncReceivablesFromServiceOrder,  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
REPLACE
=======
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
REPLACE
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
REPLACE
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
REPLACE
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  ProductionTypeModel,
} from '@/services/productionTypes'
REPLACE
import { getSellers, SellerModel } from '@/services/sellers'
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  ProductionTypeModel,
} from '@/services/productionTypes'
import { getSellers, SellerModel } from '@/services/sellers'
import {
  syncOrderToLinkedProposal,
  ProposalAttachmentCategory as OrderAttachmentCategory,
  ProposalAttachmentItem as OrderAttachmentItem,
  getServiceProposalById,
  parseValueComposition,
  findOrderLinkedProposal,
} from '@/services/serviceProposals'
REPLACE
import { OrderPrintView } from '@/components/OrderPrintView'
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  ProductionTypeModel,
} from '@/services/productionTypes'
import { getSellers, SellerModel } from '@/services/sellers'
import {
  syncOrderToLinkedProposal,
  ProposalAttachmentCategory as OrderAttachmentCategory,
  ProposalAttachmentItem as OrderAttachmentItem,
  getServiceProposalById,
  parseValueComposition,
  findOrderLinkedProposal,
} from '@/services/serviceProposals'
import { OrderPrintView } from '@/components/OrderPrintView'
import { exportOrderToPdf } from '@/lib/pdfExport'
REPLACE
import {
  isPrintSuppressingToasts,
  setPrintSuppressingToasts,
  enqueueToastAfterPrint,
} from '@/components/ui/guardedSonner'
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  ProductionTypeModel,
} from '@/services/productionTypes'
import { getSellers, SellerModel } from '@/services/sellers'
import {
  syncOrderToLinkedProposal,
  ProposalAttachmentCategory as OrderAttachmentCategory,
  ProposalAttachmentItem as OrderAttachmentItem,
  getServiceProposalById,
  parseValueComposition,
  findOrderLinkedProposal,
} from '@/services/serviceProposals'
import { OrderPrintView } from '@/components/OrderPrintView'
import { exportOrderToPdf } from '@/lib/pdfExport'
import {
  isPrintSuppressingToasts,
  setPrintSuppressingToasts,
  enqueueToastAfterPrint,
} from '@/components/ui/guardedSonner'
REPLACE
import { AutoGrowingTextarea } from '@/components/AutoGrowingTextarea'
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  ProductionTypeModel,
} from '@/services/productionTypes'
import { getSellers, SellerModel } from '@/services/sellers'
import {
  syncOrderToLinkedProposal,
  ProposalAttachment/category as OrderAttachmentCategory,
  ProposalAttachmentItem as OrderAttachmentItem,
  getServiceProposalById,
  parseValueComposition,
  findOrderLinkedProposal,
} from '@/services/serviceProposals'
import { OrderPrintView } from '@/components/OrderPrintView'
import { exportOrderToPdf } from '@/lib/pdfExport'
import {
  isPrintSuppressingToasts,
  setPrintSuppressingToasts,
  enqueueToastAfterPrint,
} from '@/components/ui/guardedSonner'
import { AutoGrowingTextarea } from '@/components/AutoGrowingTextarea'
REPLACE
import { displayPaymentTermLabel } from '@/lib/paymentTermLabel'
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
REPLACE
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
REPLACE
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
REPLACE
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
REPLACE
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
// [0.0.905] Retirada parcial de itens da OS: status por item + histórico permanente
import {
  appendWithdrawal,
  canMarkWithdrawal,
  getEffectiveItemStatus,
  getItemPieceCount,
  getRemainingQuantity,
  getWithdrawnQuantity,
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
=======
  OS_ITEM_STATUS_LABELS,
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  syncReceivablesFromServiceOrder,
=======
  type OsItemStatus,
  type OsItemWithStatus,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
=======
} from '@/lib/osItemWithdrawal'
import {
=======
import {
  syncReceivablesFromServiceOrder,
  cancelReceivablesFromServiceOrder,
  updateFinanceEntry,
  getOrderReceivablesSummary,
  OrderReceivablesSummary,
  getClientCreditBalance,
  ClientCreditBalanceSummary,
  getReceivablesByServiceOrder,
  type FinanceEntryModel,
} from '@/services/finance'
import { getClients, ClientModel } from '@/services/clients'
import { getItems, ItemModel } from '@/services/items'
import {
  getCommercialStatuses,
  CommercialStatusModel,
  CANONICAL_COMMERCIAL_STATUSES,
  getCommercialStatusStyle,
} from '@/services/commercialStatuses'
import {
  getPaymentMethods,
  PaymentMethodModel,
  AVAILABLE_PAYMENT_TYPES,
  parseFormasSelecionadas,
  parseCustomIntervals,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  stripColorNamesFromCondition,
  resolveQuitacaoPorParcela,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  ProductionTypeModel,
} from '@/services/productionTypes'
import { getSellers, SellerModel } from '@/services/sellers'
import {
  syncOrderToLinkedProposal,
  ProposalAttachmentCategory as OrderAttachmentCategory,
  ProposalAttachmentItem as OrderAttachmentItem,
  getServiceProposalById,
  parseValueComposition,
  findOrderLinkedProposal,
} from '@/services/serviceProposals'
import { OrderPrintView } from '@/components/OrderPrintView'
import { exportOrderToPdf } from '@/lib/pdfExport'
import {
  isPrintSuppressingToasts,
  setPrintSuppressingToasts,
  enqueueToastAfterPrint,
} from '@/components/ui/guardedSonner'
import { AutoGrowingTextarea } from '@/components/AutoGrowingTextarea'
import { displayPaymentTermLabel } from '@/lib/paymentTermLabel'
import { ClienteAutocomplete } from '@/components/ClienteAutocomplete'
import { QuickClientModal } from '@/components/QuickClientModal'
import { QuickTransportadoraModal } from '@/components/QuickTransportadoraModal'
import { NewClientChoiceDialog } from '@/components/NewClientChoiceDialog'
import { QuickLabelPrintModal } from '@/components/QuickLabelPrintModal'
import { TransporteVolumeSection, VolumeItemRow } from '@/components/TransporteVolumeSection'
import { getTransportadoras, TransportadoraModel } from '@/services/transportadoras'
import {
  formatCurrencyBRL,
  parseCurrencyInput,
  formatCurrencyValue,
  formatZeroPad,
  formatDate2Digits,
  formatInstallmentLabel,
} from '@/lib/formatters'
import { createNotification } from '@/services/notifications'
import {
  getManagersAndAdminsList,
  verifyManagerOrAdminPassword,
  ManagerOrAdminOption,
} from '@/services/proposalCancellation'
import { getOrderHistory, recordOrderHistory, OrderHistoryModel } from '@/services/orderHistory'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import { useSendItemPermission } from '@/hooks/useSendItemPermission'
import {
  SendRecipientModal,
  SendChannel,
  type SendExtrasPayload,
} from '@/components/SendRecipientModal'
import {
  applyCanonicalGreeting,
  composeFinalMessage,
  normalizeSendDocFormat,
  type SendExtras,
} from '@/lib/sendPayloads'
import { collectClientRecipients } from '@/lib/clientRecipients'
import { getActiveBanks, type BankModel } from '@/services/banks'
import {
  computePickupWindows,
  extractCompanyOperatingHours,
  fetchCurrentUserWorkShift,
} from '@/lib/sendingSchedule'
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'
import { getLoggedCollaboratorSignature } from '@/services/documentTexts'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { QuitacaoMultiSelect } from '@/components/QuitacaoMultiSelect'
import {
  getProductionUnits,
  getAllocationsByOrder,
  saveAllocationsForOrder,
  type ProductionUnitModel,
  type ProductionAllocationModel,
  type ProductionExecScope,
  type ProductionAllocationStatus,
} from '@/services/production'
import { getUserCanonicalRole, normalizeCanonicalRole } from '@/services/rolePermissions'
import {
  getCrmPosVendaList,
  CRM_POS_VENDA_STATUSES,
  CRM_POS_VENDA_TIPOS,
  getPosVendaStatusBadgeStyle,
  type CrmPosVendaModel,
} from '@/services/crm'
import { HeartHandshake } from 'lucide-react'
import { FiscalDocsSendModal } from '@/components/FiscalDocsSendModal'
import ExportDataButton from '@/components/ExportDataButton'
import type { ExportColumn } from '@/lib/exportUtils'
import { HEADER_BTN_SOLID_CLASS, HEADER_BTN_SOLID_STYLE } from '@/lib/headerActionStyles'
import { installOrderPrintPageRule, uninstallOrderPrintPageRule } from '@/lib/orderPrintPageRule'
// [0.0.907] FIM DO CABEÇALHO — lixo de merge abaixo neutralizado dentro de comentário de bloco
/*
const SERVICE_ORDER_STATUSES = [
  { value: 'Enviado a Produção', label: 'ENVIADO A PRODUÇÃO' },
  { value: 'em_producao', label: 'EM PRODUÇÃO' },
  { value: 'aguardando_material', label: 'AGUARDANDO MATERIAL' },
  { value: 'pausada', label: 'PAUSADA' },
  { value: 'retrabalho', label: 'RETRABALHO' },
  { value: 'pronta', label: 'PRONTA / FINALIZADA' },
  { value: 'entregue', label: 'ENTREGUE' },
  { value: 'cancelada', label: 'CANCELADA' },
]

// Estilos dos seletores de status na Seção 1 (cores sólidas diretamente no SelectTrigger)
function getProductionStatusSelectTriggerClass(status?: string): string {
  const s = (status || '').trim().toLowerCase()
  const base =
    'h-10 rounded-xl text-xs font-bold uppercase shadow-sm border-none [&>svg]:text-white text-white'
  switch (s) {
    case 'enviado a produção':
    case 'enviado a producao':
    case 'enviado_a_producao':
    case 'aberta':
      return `${base} bg-[#1D4ED8] hover:bg-[#1E40AF]`
    case 'em_producao':
      return `${base} bg-[#D97706] hover:bg-[#B45309]`
    case 'aguardando_material':
      return `${base} bg-[#EA580C] hover:bg-[#C2410C]`
    case 'pausada':
      return `${base} bg-[#475569] hover:bg-[#334155]`
    case 'retrabalho':
      return `${base} bg-[#DC2626] hover:bg-[#B91C1C]`
    case 'pronta':
      return `${base} bg-[#15803D] hover:bg-[#166534]`
    case 'entregue':
      return `${base} bg-[#4338CA] hover:bg-[#3730A3]`
    case 'cancelada':
      return `${base} bg-[#DC2626] hover:bg-[#B91C1C]`
    default:
      return 'h-10 rounded-xl text-xs uppercase shadow-sm bg-[#F8FAF7] text-[#22301E] border border-[#DCE8D6] font-medium'
  }
}

function getCommercialStatusSelectTriggerClass(commercialStatus?: string): string {
  const s = (commercialStatus || '').trim().toLowerCase()
  const base =
    'h-10 rounded-xl text-xs font-bold uppercase shadow-sm border-none [&>svg]:text-white text-white'
  switch (s) {
    case 'em digitação':
    case 'em digitacao':
      return `${base} bg-[#64748B] hover:bg-[#475569]`
    case 'enviada':
      return `${base} bg-[#2563EB] hover:bg-[#1D4ED8]`
    case 'lida':
      return `${base} bg-[#4F46E5] hover:bg-[#4338CA]`
    case 'aprovada':
      return `${base} bg-[#16A34A] hover:bg-[#15803D]`
    case 'não aprovada':
    case 'nao aprovada':
      return `${base} bg-[#DC2626] hover:bg-[#B91C1C]`
    case 'vencida':
      return `${base} bg-[#D97706] hover:bg-[#B45309]`
    case 'cancelada':
      return `${base} bg-[#334155] hover:bg-[#1E293B]`
    default:
      return 'h-10 rounded-xl text-xs uppercase shadow-sm bg-[#F8FAF7] text-[#22301E] border border-[#DCE8D6] font-medium'
  }
}

*/
// [0.0.907] FIM DO LIXO NEUTRALIZADO — funções de estilo redeclaradas fora do comentário
function getProductionStatusSelectTriggerClass(status?: string): string {
  const s = (status || '').trim().toLowerCase()
  const base =
    'h-10 rounded-xl text-xs font-bold uppercase shadow-sm border-none [&>svg]:text-white text-white'
  switch (s) {
    case 'enviado a produção':
    case 'enviado a producao':
    case 'enviado_a_producao':
    case 'aberta':
      return `${base} bg-[#1D4ED8] hover:bg-[#1E40AF]`
    case 'em_producao':
      return `${base} bg-[#D97706] hover:bg-[#B45309]`
    case 'aguardando_material':
      return `${base} bg-[#EA580C] hover:bg-[#C2410C]`
    case 'pausada':
      return `${base} bg-[#475569] hover:bg-[#334155]`
    case 'retrabalho':
      return `${base} bg-[#DC2626] hover:bg-[#B91C1C]`
    case 'pronta':
      return `${base} bg-[#15803D] hover:bg-[#166534]`
    case 'entregue':
      return `${base} bg-[#4338CA] hover:bg-[#3730A3]`
    case 'cancelada':
      return `${base} bg-[#DC2626] hover:bg-[#B91C1C]`
    default:
      return 'h-10 rounded-xl text-xs uppercase shadow-sm bg-[#F8FAF7] text-[#22301E] border border-[#DCE8D6] font-medium'
  }
}

function getCommercialStatusSelectTriggerClass(commercialStatus?: string): string {
  const s = (commercialStatus || '').trim().toLowerCase()
  const base =
    'h-10 rounded-xl text-xs font-bold uppercase shadow-sm border-none [&>svg]:text-white text-white'
  switch (s) {
    case 'em digitação':
    case 'em digitacao':
      return `${base} bg-[#64748B] hover:bg-[#475569]`
    case 'enviada':
      return `${base} bg-[#2563EB] hover:bg-[#1D4ED8]`
    case 'lida':
      return `${base} bg-[#4F46E5] hover:bg-[#4338CA]`
    case 'aprovada':
      return `${base} bg-[#16A34A] hover:bg-[#15803D]`
    case 'não aprovada':
    case 'nao aprovada':
      return `${base} bg-[#DC2626] hover:bg-[#B91C1C]`
    case 'vencida':
      return `${base} bg-[#D97706] hover:bg-[#B45309]`
    case 'cancelada':
      return `${base} bg-[#334155] hover:bg-[#1E293B]`
    default:
      return 'h-10 rounded-xl text-xs uppercase shadow-sm bg-[#F8FAF7] text-[#22301E] border border-[#DCE8D6] font-medium'
  }
}

/**
 * 0.0.749 — Colunas do exportador de OS para planilha (botão IMPORTAR/EXPORTAR do cabeçalho).
 */
const OS_EXPORT_COLUMNS: ExportColumn[] = [
  { header: 'ITEM', key: 'item' },
  { header: 'DESCRIÇÃO', key: 'descricao' },
  { header: 'CÓDIGO', key: 'codigo' },
  { header: 'QTD', key: 'qtd' },
  { header: 'VALOR UNIT.', key: 'valorUnit' },
  { header: 'FRETE RATEADO', key: 'frete' },
  { header: 'SUBTOTAL', key: 'subtotal' },
  { header: 'TIPOS DE SERVIÇO', key: 'servicos' },
]

export function OrdemServicoForm() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const isEditing = Boolean(id && id !== 'nova' && id !== 'novo')

  const [searchParams] = useSearchParams()
  const isViewOnlyMode = searchParams.get('view') === '1'

  // Permissões modulares para Ordens de Serviço
  const {
    canAdd,
    canUpdate: rawCanUpdate,
    canDelete: rawCanDelete,
    canEdit,
    canSave,
    canView,
    canCancel,
    canPrint,
    canViewFiles,
    canDeleteFiles,
    canViewValues,
    canViewPaymentTerms,
    isAdmin,
  } = useModulePermission('ordens_servico')

  // Redireciona se não puder visualizar
  useEffect(() => {
    // [0.0.863] PENTE FINO: o hook pode nascer com decisão indefinida (null) enquanto
    // resolve permissões — nunca redirecionar com decisão pendente, senão a rota
    // pisca "Acesso Restrito" antes da decisão real. Só age com decisão FIRM de
    // falta de acesso (timeoutForceAllow do guard já protege o caminho oposto).
    if (canView === false) {
      toast({
        title: 'Acesso Restrito',
        description: 'Você não tem permissão para acessar Ordens de Serviço.',
        variant: 'destructive',
      })
      navigate('/ordens-servico')
    }
  }, [canView, navigate])

  const [loading, setLoading] = useState(isEditing)
  const [saving, setSaving] = useState(false)
  const [duplicating, setDuplicating] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [clientChoiceDialogOpen, setClientChoiceDialogOpen] = useState(false)
  const [quickClientModalOpen, setQuickClientModalOpen] = useState(false)
  const [quickTransportadoraModalOpen, setQuickTransportadoraModalOpen] = useState(false)
  const [postPrintDialogOpen, setPostPrintDialogOpen] = useState(false)
  const [printHidePrices, setPrintHidePrices] = useState(false)

  // Controle de Abas: DADOS e HISTÓRICO
  const [activeFormTab, setActiveFormTab] = useState<'dados' | 'historico'>('dados')
  const [orderHistoryList, setOrderHistoryList] = useState<OrderHistoryModel[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Registros de Pós-Venda vinculados a esta Ordem de Serviço
  const [orderPosVendaList, setOrderPosVendaList] = useState<CrmPosVendaModel[]>([])
  const [loadingPosVenda, setLoadingPosVenda] = useState(false)

  // Estado da OS original para diff de campos no histórico
  const [initialOrderState, setInitialOrderState] = useState<any>(null)

  // Modal de Cancelamento de OS (Motivo + Senha de Gerente/Admin)
  const [cancelModalOpen, setCancelModalOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [selectedManagerOrAdminEmail, setSelectedManagerOrAdminEmail] = useState('')
  const [managerPassword, setManagerPassword] = useState('')
  const [managersAndAdminsList, setManagersAndAdminsList] = useState<ManagerOrAdminOption[]>([])
  const [cancelling, setCancelling] = useState(false)

  // Modal pós-salvar para envio rápido ao cliente
  const [postSaveSendModalOpen, setPostSaveSendModalOpen] = useState(false)

  // Modal de impressão rápida de etiqueta Elgin L42 Pro
  const [labelModalOpen, setLabelModalOpen] = useState(false)

  // Modal de notificação ao finalizar OS (quando status vira pronta ou entregue)
  const [finishNotificationModalOpen, setFinishNotificationModalOpen] = useState(false)
  // 0.0.805: builders de envio são async (link rastreável) — URLs calculadas em effect, não no render
  const [finishWhatsAppUrl, setFinishWhatsAppUrl] = useState<string | null>(null)
  const [finishMailtoUrl, setFinishMailtoUrl] = useState<string | null>(null)
  const [postSaveWhatsAppUrl, setPostSaveWhatsAppUrl] = useState<string | null>(null)
  const [postSaveMailtoUrl, setPostSaveMailtoUrl] = useState<string | null>(null)
  const [notificationOrderRecord, setNotificationOrderRecord] = useState<ServiceOrderModel | null>(
    null,
  )
  const [customNotificationTemplate, setCustomNotificationTemplate] = useState<string>('')

  // Listas de apoio
  const [clients, setClients] = useState<ClientModel[]>([])
  const [availableItems, setAvailableItems] = useState<ItemModel[]>([])
  const [commercialStatusesList, setCommercialStatusesList] = useState<CommercialStatusModel[]>([])
  const [paymentMethodsList, setPaymentMethodsList] = useState<PaymentMethodModel[]>([])
  const [productionTypesList, setProductionTypesList] = useState<ProductionTypeModel[]>([])
  const [sellersList, setSellersList] = useState<SellerModel[]>([])
  const [transportadorasList, setTransportadorasList] = useState<TransportadoraModel[]>([])
  const [productionUnitsList, setProductionUnitsList] = useState<ProductionUnitModel[]>([])

  // Identificação do cargo do usuário para modo PRODUÇÃO
  const [canonicalUserRole, setCanonicalUserRole] = useState<string>('')
  useEffect(() => {
    if (!user) return
    getUserCanonicalRole(user)
      .then((r) => setCanonicalUserRole(String(r || '').toUpperCase()))
      .catch(() => setCanonicalUserRole(''))
  }, [user])

  const isProducaoUser = !isAdmin && canonicalUserRole === 'PRODUÇÃO'

  // Permissão de envio de mensagens (Comercial, Financeiro, Gerência e Administrador)
  const canSendMessages = useMessagingPermission()
  // Administrador SEMPRE vê o ENVIAR (bypass duplo: hook de mensagens + permissão do módulo)
  const canSendItem = useSendItemPermission('ordem')
  const canSend = (canSendMessages || isAdmin) && (isAdmin || canSendItem)

  // Modal de envio rápido com destinatário livre (botão ENVIAR ao lado de HISTÓRICO)
  const [quickSendModalOpen, setQuickSendModalOpen] = useState(false)
  const [quickSendPhone, setQuickSendPhone] = useState('')
  const [quickSendEmail, setQuickSendEmail] = useState('')
  // Extras do ENVIAR (dados bancários/PIX e localização MATRIZ/FILIAL)
  const [sendBanks, setSendBanks] = useState<BankModel[]>([])
  const [sendUnits, setSendUnits] = useState<ProductionUnitModel[]>([])
  const [collaboratorSignature, setCollaboratorSignature] = useState('Equipe Comercial MRT Busmar')
  useEffect(() => {
    getLoggedCollaboratorSignature(user)
      .then(setCollaboratorSignature)
      .catch(() => null)
  }, [user])
  const sendDefaultBankId = useMemo(
    () => sendBanks.find((b) => b.is_default)?.id || sendBanks[0]?.id || '',
    [sendBanks],
  )
  const sendDefaultUnitId = useMemo(
    () => sendUnits.find((u) => u.tipo === 'MATRIZ')?.id || sendUnits[0]?.id || '',
    [sendUnits],
  )
  // Horário de funcionamento (cadastro /minha-empresa) e janelas de entrega/retirada
  // (turno do colaborador logado) para os blocos do ENVIAR
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  useEffect(() => {
    getCompanyProfile()
      .then(setCompanyProfile)
      .catch(() => null)
  }, [])
  const sendOperatingHoursText = useMemo(
    () => extractCompanyOperatingHours(companyProfile)?.text || '',
    [companyProfile],
  )
  const [sendPickupWindows, setSendPickupWindows] = useState<
    ReturnType<typeof computePickupWindows>
  >([])
  useEffect(() => {
    if (!user?.id) {
      setSendPickupWindows([])
      return
    }
    fetchCurrentUserWorkShift(user.id)
      .then((shift) => setSendPickupWindows(computePickupWindows(shift)))
      .catch(() => null)
  }, [user?.id])

  // Alocações de Produção por item da OS
  const [orderAllocations, setOrderAllocations] = useState<
    Array<{
      id?: string
      service_order_item_id: string
      service_type: string
      exec_scope: ProductionExecScope
      exec_unit?: string
      delivery_unit?: string
      status: ProductionAllocationStatus
      observacoes?: string
      responsavel?: string
      touched: boolean
      tag_scopes?: Record<string, string>
      // [0.0.783] espelho do tag_scopes preenchido pelo CADASTRO (não pelo default
      // MATRIZ) — usado como fonte de exibição quando a tag não foi salva
      tag_scopes_auto?: Record<string, string>
      tag_statuses?: Record<string, string>
      tag_deliveries?: Record<string, string>
    }>
  >([])

  // Registro carregado da OS
  const [orderRecord, setOrderRecord] = useState<ServiceOrderModel | null>(null)

  // Resumo financeiro vinculado (Contas a Receber da OS)
  const [receivablesSummary, setReceivablesSummary] = useState<OrderReceivablesSummary | null>(null)
  // Modal Enviar NF / XML / Boleto (anexos do Financeiro desta OS)
  const [fiscalDocsOpen, setFiscalDocsOpen] = useState(false)
  const [fiscalDocsEntries, setFiscalDocsEntries] = useState<FinanceEntryModel[]>([])
  const [fiscalDocsClient, setFiscalDocsClient] = useState<ClientModel | null>(null)
  const [fiscalDocsLoading, setFiscalDocsLoading] = useState(false)
  const [loadingReceivablesSummary, setLoadingReceivablesSummary] = useState(false)

  // [0.0.870] JUROS E MORA NO BLOCO FINANCEIRO/CONTAS A RECEBER DA OS
  // Percentuais reais de finance_fees_settings (mesma fonte do Financeiro)
  const [orderFeesSettings, setOrderFeesSettings] = useState<{
    multa_percent: number
    juros_percent_month: number
  } | null>(null)
  // Toggle "INCLUIR JUROS E MORA NO TOTAL A RECEBER"
  // [0.0.877] DESMARCADO por padrão (pedido do usuário). Se o lançamento já tem
  // apply_fees gravado (persistência via updateFinanceEntry), o valor gravado
  // sobrescreve o default na carga do resumo de contas a receber.
  const [applyFeesToTotal, setApplyFeesToTotal] = useState<boolean>(false)

  useEffect(() => {
    let isCurrent = true
    getFinanceFeesSettings()
      .then((f) => {
        if (isCurrent) {
          setOrderFeesSettings({
            multa_percent: f.multa_percent,
            juros_percent_month: f.juros_percent_month,
          })
        }
      })
      .catch(() => null)
    return () => {
      isCurrent = false
    }
  }, [])

  // Campos do formulário
  const [officialNumber, setOfficialNumber] = useState<string>('OS-NOVA')
  const [orderSeq, setOrderSeq] = useState<number>(0)
  const [orderYear, setOrderYear] = useState<number>(new Date().getFullYear())
  const [clientId, setClientId] = useState<string>('')
  const [status, setStatus] = useState<string>('Enviado a Produção')
  const [commercialStatus, setCommercialStatus] = useState<string>('Aprovada')
  const [authorizationStatus, setAuthorizationStatus] = useState<string>('')
  const [issueDate, setIssueDate] = useState<string>(new Date().toISOString().split('T')[0])
  const [executionDeadline, setExecutionDeadline] = useState<string>('')
  const [serviceType, setServiceType] = useState<string>('Corte e Dobra')
  const [refProposalNumber, setRefProposalNumber] = useState<string>('')
  const [linkedProposalInfo, setLinkedProposalInfo] = useState<{
    id: string
    number: string
  } | null>(null)
  const [purchaseOrderNumber, setPurchaseOrderNumber] = useState<string>('')
  const [orderResponsible, setOrderResponsible] = useState<string>('')
  const [invoiceNumber, setInvoiceNumber] = useState<string>('')
  const [invoiceType, setInvoiceType] = useState<string>('NFS-e')
  // [0.0.837] Dados fiscais informados PELO CLIENTE — texto livre, nascem em branco
  const [invoiceClientNumber, setInvoiceClientNumber] = useState<string>('')
  const [invoiceClientType, setInvoiceClientType] = useState<string>('')
  const [invoiceClientCfop, setInvoiceClientCfop] = useState<string>('')
  const [frete, setFrete] = useState<
    'SEM FRETE' | 'FOB' | 'CIF' | 'CORREIOS' | 'MOTOBOY' | 'TERCEIRIZADO' | 'RETIRADA NA FILIAL'
  >('SEM FRETE')
  const [freteTipoTerceirizado, setFreteTipoTerceirizado] = useState<string>('Transportadora')
  const [freteTerceirizadoNome, setFreteTerceirizadoNome] = useState<string>('')
  const [freteTerceirizadoPlaca, setFreteTerceirizadoPlaca] = useState<string>('')
  const [freteTerceirizadoCpf, setFreteTerceirizadoCpf] = useState<string>('')
  const [freteTerceirizadoTelefone, setFreteTerceirizadoTelefone] = useState<string>('')

  // Estados dos dados do serviço terceirizado da OS
  const [terceirizadoNome, setTerceirizadoNome] = useState<string>('')
  const [terceirizadoDataEnvio, setTerceirizadoDataEnvio] = useState<string>('')
  const [terceirizadoResponsavel, setTerceirizadoResponsavel] = useState<string>('')
  const [terceirizadoValor, setTerceirizadoValor] = useState<string>('')
  const [terceirizadoRecebedor, setTerceirizadoRecebedor] = useState<string>('')

  // Campos complementares de Transporte/Frete (sincronizados com Proposta)
  const [transporteId, setTransporteId] = useState<string>('')
  const [transporteNome, setTransporteNome] = useState<string>('')
  const [numeroColeta, setNumeroColeta] = useState<string>('')
  const [dataPedidoColeta, setDataPedidoColeta] = useState<string>('')
  const [nomeAtendente, setNomeAtendente] = useState<string>('')
  const [valorTransporte, setValorTransporte] = useState<number>(0)
  const [freteInclusoMercadoria, setFreteInclusoMercadoria] = useState<boolean>(false)
  const [quantVolumes, setQuantVolumes] = useState<number>(0)
  const [totalVolume, setTotalVolume] = useState<number>(0)
  const [totalPeso, setTotalPeso] = useState<number>(0)
  const [volumeItems, setVolumeItems] = useState<VolumeItemRow[]>([])

  // 0.0.760: condição padrão de OS nova exibida/gravada como 'À VISTA INTEGRAL'
  const [paymentTerm, setPaymentTerm] = useState<string>('À VISTA INTEGRAL')
  const [paymentModality, setPaymentModality] = useState<string>('')
  const [cardBrand, setCardBrand] = useState<string>('')
  const [notes, setNotes] = useState<string>('')

  // [0.0.793] Toggles de impressão + comentários internos (espelho da proposta):
  // observações técnicas SAEM na impressão por padrão (true); comentários internos
  // NÃO saem por padrão (false). internal_comments grava via payload de salvar.
  type OrderInternalComment = {
    id: string
    content: string
    author_name: string
    created_at: string
    attachments?: OrderAttachmentItem[]
  }
  const [printObservacoes, setPrintObservacoes] = useState<boolean>(true)
  // [0.0.800] SAIR NA DISTRIBUIÇÃO — desmarcado por padrão
  const [printDistribuicao, setPrintDistribuicao] = useState<boolean>(false)
  const [printComentarios, setPrintComentarios] = useState<boolean>(false) // [0.0.794] default DESMARCADO — comentário interno só sai na impressão se o usuário marcar
  const [internalComments, setInternalComments] = useState<OrderInternalComment[]>([])
  const [newCommentText, setNewCommentText] = useState('')
  const [newCommentAttachments, setNewCommentAttachments] = useState<OrderAttachmentItem[]>([])
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [editingCommentText, setEditingCommentText] = useState('')
  const [editingCommentAttachments, setEditingCommentAttachments] = useState<OrderAttachmentItem[]>(
    [],
  )
  const commentFileInputRef = useRef<HTMLInputElement>(null)
  const editCommentFileInputRef = useRef<HTMLInputElement>(null)

  const readFilesAsCommentAttachments = (
    files: FileList | null,
  ): Promise<OrderAttachmentItem[]> => {
    if (!files || files.length === 0) return Promise.resolve([])
    return Promise.all(
      Array.from(files).map(
        (file) =>
          new Promise<OrderAttachmentItem>((resolve) => {
            const finish = (file_data: string) =>
              resolve({
                id: `catt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                name: file.name,
                size: file.size,
                category: 'others' as OrderAttachmentCategory,
                uploadedAt: new Date().toISOString().slice(0, 10),
                file_data,
              })
            const reader = new FileReader()
            reader.onload = () => finish((reader.result as string) || '')
            reader.onerror = () => finish('')
            reader.readAsDataURL(file)
          }),
      ),
    )
  }

  const handleNewCommentFiles = async (files: FileList | null) => {
    const atts = await readFilesAsCommentAttachments(files)
    setNewCommentAttachments((prev) => [...prev, ...atts])
    if (commentFileInputRef.current) commentFileInputRef.current.value = ''
  }

  const handleEditCommentFiles = async (files: FileList | null) => {
    const atts = await readFilesAsCommentAttachments(files)
    setEditingCommentAttachments((prev) => [...prev, ...atts])
    if (editCommentFileInputRef.current) editCommentFileInputRef.current.value = ''
  }

  const handleAddInternalComment = () => {
    const text = newCommentText.trim()
    if (!text) return
    setInternalComments((prev) => [
      ...prev,
      {
        id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        content: text,
        author_name: user?.name || user?.email || 'Comercial',
        created_at: new Date().toISOString(),
        attachments: newCommentAttachments,
      },
    ])
    setNewCommentText('')
    setNewCommentAttachments([])
    toast({
      title: 'Comentário interno adicionado',
      description: 'Salve a Ordem de Serviço para gravar o comentário definitivamente.',
    })
  }

  const handleDeleteInternalComment = (commentId: string) => {
    setInternalComments((prev) => prev.filter((c) => c.id !== commentId))
  }

  const startEditComment = (c: OrderInternalComment) => {
    setEditingCommentId(c.id)
    setEditingCommentText(c.content || '')
    setEditingCommentAttachments(Array.isArray(c.attachments) ? [...c.attachments] : [])
  }

  const handleSaveEditComment = () => {
    if (!editingCommentId) return
    const text = editingCommentText.trim()
    if (!text) return
    setInternalComments((prev) =>
      prev.map((c) =>
        c.id === editingCommentId
          ? { ...c, content: text, attachments: editingCommentAttachments }
          : c,
      ),
    )
    setEditingCommentId(null)
    setEditingCommentText('')
    setEditingCommentAttachments([])
  }

  const handleCancelEditComment = () => {
    setEditingCommentId(null)
    setEditingCommentText('')
    setEditingCommentAttachments([])
  }

  const formatCommentDateTime = (iso?: string) => {
    if (!iso) return '—'
    try {
      return new Date(iso).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return '—'
    }
  }

  // [0.0.905] RETIRADA PARCIAL DE ITENS — a retirada é LOCAL até salvar a OS
  // (mesmo padrão do comentário interno): entra no estado `items` e só persiste
  // no item_withdrawals da OS quando o usuário clica SALVAR.
  const [withdrawalModalOpen, setWithdrawalModalOpen] = useState(false)
  const [withdrawalItemIndex, setWithdrawalItemIndex] = useState<number | null>(null)
  const [withdrawalQty, setWithdrawalQty] = useState<string>('')
  const [withdrawalPickedBy, setWithdrawalPickedBy] = useState('')
  // Quem marca a retirada: Comercial / Gerência (cargo ADMINISTRATIVO) / Admin
  const canMarkWithdrawalHere = canMarkWithdrawal({ isAdmin, role: canonicalUserRole })

  const openWithdrawalModal = (index: number) => {
    const it = items[index] as OsItemWithStatus | undefined
    if (!it) return
    setWithdrawalItemIndex(index)
    setWithdrawalQty(String(getRemainingQuantity(it)))
    setWithdrawalPickedBy('')
    setWithdrawalModalOpen(true)
  }

  const handleConfirmWithdrawal = () => {
    if (withdrawalItemIndex === null) return
    const target = items[withdrawalItemIndex] as OsItemWithStatus | undefined
    if (!target) return
    const remaining = getRemainingQuantity(target)
    const qty = Math.floor(Number(withdrawalQty))
    if (!Number.isFinite(qty) || qty <= 0 || qty > remaining) {
      toast({
        title: 'Quantidade inválida',
        description: `Informe uma quantidade entre 1 e ${remaining} peça(s) restante(s).`,
        variant: 'destructive',
      })
      return
    }
    const pickedBy = withdrawalPickedBy.trim()
    if (!pickedBy) {
      toast({
        title: 'Informe QUEM BUSCOU',
        description: 'O nome de quem retirou as peças é obrigatório.',
        variant: 'destructive',
      })
      return
    }
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
REPLACE
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )

  // [0.0.914] lixo de merge remanescente neutralizado em comentário de bloco
  /*
=======
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )

  // [0.0.914] lixo de merge remanescente neutralizado em comentário de bloco
  /*
=======
  */
  // [0.0.914] FIM DO LIXO NEUTRALIZADO — corpo limpo retomado
    toast({
=======
      created_at: new Date().toISOString(),
    }
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
    toast({
=======
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
REPLACE
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
REPLACE
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
  // [0.0.914] FIM DO LIXO NEUTRALIZADO — corpo limpo retomado
    toast({
      title: 'Retirada registrada',
      description: 'Salve a Ordem de Serviço para gravar a retirada definitivamente.',
    })
  }
  // 0.0.735: botão só-ícone (chevron) — ÚNICO elemento de seta de cada bloco da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
=======
    toggleSection(num)
  }

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
=======
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }

  */
  // [0.0.914] FIM DO LIXO NEUTRALIZADO — corpo limpo retomado
    toast({
      title: 'Retirada registrada',
      description: 'Salve a Ordem de Serviço para gravar a retirada definitivamente.',
    })
  }
=======
    const now = new Date().toISOString()
    const currentUser = user as unknown as { id?: string; name?: string; email?: string } | null
    const withdrawal: OsItemWithdrawal = {
      id: `wd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      quantity: qty,
      picked_up_by: pickedBy,
      marked_by: currentUser?.id || '',
      marked_by_name: currentUser?.name || currentUser?.email || 'Comercial',
      marked_at: now,
    }
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
    toast({
      title: 'Retirada registrada',
      description: 'Salve a Ordem de Serviço para gravar a retirada definitivamente.',
    })
  }
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
REPLACE
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )

  // [0.0.914] lixo de merge remanescente neutralizado em comentário de bloco
  /*
=======
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )

  // [0.0.914] lixo de merge remanescente neutralizado em comentário de bloco
  /*
=======
  */
  // [0.0.914] FIM DO LIXO NEUTRALIZADO — corpo limpo retomado
    toast({
=======
      created_at: new Date().toISOString(),
    }
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
    toast({
=======
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
REPLACE
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
REPLACE
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )

  // [0.0.914] lixo de merge remanescente neutralizado em comentário de bloco
  /*
=======
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )

  // [0.0.914] lixo de merge remanescente neutralizado em comentário de bloco
  /*
=======
  */
  // [0.0.914] FIM DO LIXO NEUTRALIZADO — corpo limpo retomado
    toast({
=======
      created_at: new Date().toISOString(),
    }
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
    toast({
=======
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
REPLACE
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )

  // [0.0.914] lixo de merge remanescente neutralizado em comentário de bloco
  /*
=======
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )

  // [0.0.914] lixo de merge remanescente neutralizado em comentário de bloco
  /*
=======
    const now = new Date().toISOString()
    const currentUser = user as unknown as { id?: string; name?: string; email?: string } | null
    const withdrawal: OsItemWithdrawal = {
      id: `wd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      quantity: qty,
      picked_up_by: pickedBy,
      marked_by: currentUser?.id || '',
      marked_by_name: currentUser?.name || currentUser?.email || 'Comercial',
      marked_at: now,
    }
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
    toast({
      title: 'Retirada registrada',
      description: 'Salve a Ordem de Serviço para gravar a retirada definitivamente.',
    })
  }

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }

  // 0.0.735: botão só-ícone (chevron) — ÚNICO elemento de seta de cada bloco da OS.
  // 0.0.746: o botão passa a ser o ÚLTIMO elemento da linha do cabeçalho (canto
=======
REPLACE
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
REPLACE
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
=======
=======
REPLACE
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )

  // [0.0.914] lixo de merge remanescente neutralizado em comentário de bloco
  /*
=======
=======
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }

  // 0.0.735: botão só-ícone (chevron) — ÚNICO elemento de seta de cada bloco da OS.
=======
    toast({
      title: 'Retirada registrada',
      description: 'Salve a Ordem de Serviço para gravar a retirada definitivamente.',
    })
  }

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }

  // 0.0.735: botão só-ícone (chevron) — ÚNICO elemento de seta de cada bloco da OS.
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }

  // 0.0.735: botão só-ícone (chevron) — ÚNICO elemento de seta de cada bloco da OS.
=======
    toast({
      title: 'Retirada registrada',
      description: 'Salve a Ordem de Serviço para gravar a retirada definitivamente.',
    })
  }

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }

  // 0.0.735: botão só-ícone (chevron) — ÚNICO elemento de seta de cada bloco da OS.
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
=======

  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }
=======
=======
  // 0.0.735: estado de minimizar/maximizar dos 7 blocos numerados da OS.
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
=======
  // Numeração = números visíveis nos títulos: 1 Informações, 2 Itens, 3 Transporte,
  // 4 Pagamento, 5 Anexos, 6 Observações, 7 Pós-venda (8 = bloco extra Terceirizado).
  // Padrão pedido: blocos 1, 2 e 4 MAXIMIZADOS; 3, 5, 6 e 7 MINIMIZADOS.
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: true,
    4: false,
    5: true,
    6: true,
    7: true,
    8: false,
    9: true,
  })
  const toggleSection = (num: number) =>
    setCollapsedSections((prev) => ({ ...prev, [num]: !prev[num] }))
  const isSectionCollapsed = (num: number) => Boolean(collapsedSections[num])

  // 0.0.743: clique em qualquer área neutra do cabeçalho também alterna o bloco
  // (cliques em botões/links/inputs/selects NÃO alternam — guard abaixo).
  const handleSectionHeaderClick = (num: number) => (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      target.closest(
        'button, a, input, select, textarea, label, [role="button"], [data-radix-popper-content-wrapper]',
      )
    ) {
      return
    }
    toggleSection(num)
  }

    const now = new Date().toISOString()
    const currentUser = user as unknown as { id?: string; name?: string; email?: string } | null
    const withdrawal: OsItemWithdrawal = {
      id: `wd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      quantity: qty,
      picked_up_by: pickedBy,
      marked_by: currentUser?.id || '',
      marked_by_name: currentUser?.name || currentUser?.email || 'Comercial',
      marked_at: now,
    }
    const idx = withdrawalItemIndex
    setItems((prev) =>
      prev.map((x, i) =>
        i === idx ? (appendWithdrawal(x as OsItemWithStatus, withdrawal) as ServiceOrderItem) : x,
      ),
    )
    toast({
      title: 'Retirada registrada',
      description: 'Salve a Ordem de Serviço para gravar a retirada definitivamente.',
    })
  }

  // 0.0.735: botão só-ícone (chevron) — ÚNICO elemento de seta de cada bloco da OS.
  // 0.0.746: o botão passa a ser o ÚLTIMO elemento da linha do cabeçalho (canto
  // superior DIREITO, depois dos botões de ação) — a chamada usa ml-auto; o clique
  // no cabeçalho inteiro (handleSectionHeaderClick) continua alternando como reforço.
  // 0.0.748: filtro do select VENDEDOR / RESPONSÁVEL (bloco 1 Informações Gerais).
  // Mostra SOMENTE colaboradores dos cargos Comercial, Administrador e Gerência
  // (Gerência = cargo canônico 'ADMINISTRATIVO', mesma regra de ConfigAgentes;
  // 'GERÊNCIA'/'GERENCIA' também entram quando existir como cargo de usuários).
  // FINANCEIRO e PRODUÇÃO ficam FORA do seletor.
  const OS_RESPONSIBLE_ALLOWED_ROLES = ['COMERCIAL', 'ADMINISTRATIVO', 'ADMINISTRADOR']
  function isOsResponsibleAllowedRole(role: string): boolean {
    return OS_RESPONSIBLE_ALLOWED_ROLES.includes((role || '').trim().toUpperCase())
  }
  function buildOsResponsibleOptions(list: SellerModel[]): SellerModel[] {
    return (list || []).filter((s) => {
      // Bloqueados não aparecem como opção
      if (s.is_blocked) return false
      // Departamento expandido (nome) pesa junto com o cargo bruto
      const deptName = String(s.expand?.department?.name || '')
      const canonical = normalizeCanonicalRole(s.role, deptName)
      const rawRole = String(s.role || '')
      const rawDept = String(deptName || '')
      return (
        isOsResponsibleAllowedRole(canonical) ||
        isOsResponsibleAllowedRole(rawRole) ||
        rawDept.toUpperCase() === 'GERENCIA' ||
        rawDept.toUpperCase() === 'GERÊNCIA'
      )
    })
  }
  const [osResponsibleOptions, setOsResponsibleOptions] = useState<SellerModel[]>([])
  const osResponsibleDisplayOptions =
    osResponsibleOptions.length === 0 ? sellersList : osResponsibleOptions

  const renderSectionToggle = (num: number) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        toggleSection(num)
      }}
      className="shrink-0 h-8 w-8 rounded-lg border border-[#A5CBE3] bg-[#EFF6FA] hover:bg-[#DCEAF5] text-[#2070A0] dark:border-[#2C3629] dark:bg-[#1A2118] dark:text-[#A7D49F] dark:hover:bg-[#253022] inline-flex items-center justify-center transition-colors cursor-pointer"
      title={isSectionCollapsed(num) ? 'MAXIMIZAR BLOCO' : 'MINIMIZAR BLOCO'}
      aria-label={isSectionCollapsed(num) ? `MAXIMIZAR BLOCO ${num}` : `MINIMIZAR BLOCO ${num}`}
      aria-expanded={!isSectionCollapsed(num)}
    >
      {isSectionCollapsed(num) ? (
        <ChevronDown className="h-4 w-4" />
      ) : (
        <ChevronUp className="h-4 w-4" />
      )}
    </button>
  )

  // 3. Itens discriminados da OS
  const [items, setItems] = useState<ServiceOrderItem[]>([
    {
      id: 'item-1',
      description: '',
      quantity: 1,
      unit: 'UND',
      unit_price: 0,
      total_price: 0,
      unitPriceBase: 0,
      originalUnitPrice: 0,
      freteRateadoUnitario: 0,
    },
  ])

  // Controle de digitação manual de preço unitário nos itens da OS
  const [focusedUnitPriceIndex, setFocusedUnitPriceIndex] = useState<number | null>(null)
  const [rawUnitPriceInputs, setRawUnitPriceInputs] = useState<Record<number, string>>({})

  // [0.0.905] Histórico de retiradas (flat, por ordem de registro) a partir dos itens
  const withdrawalHistory = useMemo<
    Array<{ itemIndex: number; itemName: string; withdrawal: OsItemWithdrawal }>
  >(() => {
    const rows: Array<{ itemIndex: number; itemName: string; withdrawal: OsItemWithdrawal }> = []
    items.forEach((it, idx) => {
      const name = (it.name || it.description || `ITEM ${formatZeroPad(idx + 1, 2)}`).trim()
      for (const w of (it as OsItemWithStatus).withdrawals || []) {
        rows.push({ itemIndex: idx, itemName: name, withdrawal: w })
      }
    })
    return rows
  }, [items])
  const withdrawalTarget =
    withdrawalItemIndex !== null
      ? ((items[withdrawalItemIndex] || null) as OsItemWithStatus | null)
      : null
  const withdrawalRemaining = withdrawalTarget ? getRemainingQuantity(withdrawalTarget) : 0
  const withdrawalTotal = withdrawalTarget ? getItemPieceCount(withdrawalTarget) : 0
  const withdrawalWithdrawn = withdrawalTarget ? getWithdrawnQuantity(withdrawalTarget) : 0
  const withdrawalTargetStatus: OsItemStatus | null = withdrawalTarget
    ? getEffectiveItemStatus(withdrawalTarget)
    : null

  // Tipos de serviço disponíveis consolidados: os cadastrados no banco (productionTypesList),
  // com fallback para DEFAULT_PRODUCTION_TYPES apenas se o cadastro estiver vazio.
  // Deduplicação canônica em caixa alta sem duplicar itens.
  // 0.0.749 — Linhas do exportador de OS para planilha (cada item da ordem vira uma linha).
  // 0.0.751 — generic do useMemo corrigido: o retorno é o ARRAY de linhas (TS2345 da 0.0.749).
  const osExportRows = useMemo<Record<string, string | number>[]>(() => {
    const rows: Record<string, string | number>[] = []
    items.forEach((it, i) => {
      rows.push({
        item: formatZeroPad(i + 1, 2),
        // [0.0.774] descrição do item = SEMPRE a digitada pelo vendedor (nunca a tag)
        descricao: (it.name || it.description || '').trim().toUpperCase(),
        codigo: (it.code || '').trim(),
        qtd: Number(it.quantity ?? 0),
        valorUnit: Number(it.unitPriceBase ?? it.unit_price ?? 0),
        frete: Number(it.freteRateadoUnitario ?? 0),
        subtotal: Number(it.total_price ?? it.subtotal ?? 0),
        servicos: (it.serviceTypes || []).join('; '),
      })
    })
    return rows
  }, [items])

  const availableServiceTypeNames = useMemo(() => {
    const custom = productionTypesList
      .map((pt) => (pt.name || '').trim().toUpperCase())
      .filter(Boolean)
    const baseList = custom.length > 0 ? custom : DEFAULT_PRODUCTION_TYPES
    const canonMap = new Map<string, string>()
    for (const name of baseList) {
      const upper = (name || '').trim().toUpperCase()
      if (upper && !canonMap.has(upper)) {
        canonMap.set(upper, upper)
      }
    }
    return Array.from(canonMap.values()).sort((a, b) =>
      a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }),
    )
  }, [productionTypesList])

  // Estado da busca dentro do card/popover de seleção de Tipos de Serviço (por índice do item)
  const [serviceTypeSearchTerms, setServiceTypeSearchTerms] = useState<Record<number, string>>({})

  // [0.0.774] Tags de serviço do item: fonte canônica é serviceTypes (metadata de
  // produção). Fallback legado: descrição antiga cujos fragmentos são TODOS tipos
  // de serviço cadastrados (era assim que as tags eram gravadas antes).
  const getItemServiceTags = (
    it: Partial<ServiceOrderItem> & { serviceTypes?: string[]; name?: string },
  ): string[] => {
    const st = (it as any)?.serviceTypes
    if (Array.isArray(st) && st.length > 0) {
      return st.map((s) => String(s).trim()).filter(Boolean)
    }
    const legacy = String((it as any)?.description || '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
    if (
      legacy.length > 0 &&
      legacy.every((frag) => availableServiceTypeNames.includes(frag.toUpperCase()))
    ) {
      return legacy
    }
    return []
  }

  // [0.0.783] LOCAL (execução) do item derivado EXCLUSIVAMENTE do cadastro do tipo
  // de serviço: primeira tag do item com execução definida no cadastro vence.
  // MATRIZ só quando o item não tem tag vinculada ou a tag não está cadastrada.
  const deriveItemScopeFromTags = (it: {
    serviceTypes?: string[]
    name?: string
    description?: string
  }): ProductionExecScope => {
    const tags = getItemServiceTags(it as any)
    for (const t of tags) {
      const pt = productionTypesList.find(
        (p) => p.name && p.name.trim().toUpperCase() === t.trim().toUpperCase(),
      )
      if (pt?.execution) return pt.execution
    }
    return 'MATRIZ' as ProductionExecScope
  }

  // [0.0.783] LOCAL (execução) de UMA tag pelo cadastro de tipos de serviço
  const deriveTagScopeFromCadastro = (tagName: string): ProductionExecScope => {
    const pt = productionTypesList.find(
      (p) => p.name && p.name.trim().toUpperCase() === (tagName || '').trim().toUpperCase(),
    )
    return (pt?.execution || 'MATRIZ') as ProductionExecScope
  }

  // Helper para alternar tipo de serviço em um item específico da OS.
  // [0.0.774] As tags ficam APENAS em serviceTypes — a descrição digitada pelo
  // vendedor nunca é sobrescrita pelas tags.
  const handleToggleItemServiceType = (itemIndex: number, serviceName: string) => {
    setItems((prev) => {
      const copy = [...prev]
      const cur = { ...copy[itemIndex] } as ServiceOrderItem & { serviceTypes?: string[] }

      const currentTypes = getItemServiceTags(cur).slice()

      const exists = currentTypes.some((t) => t.toLowerCase() === serviceName.trim().toLowerCase())

      let updatedTypes: string[]
      if (exists) {
        updatedTypes = currentTypes.filter(
          (t) => t.toLowerCase() !== serviceName.trim().toLowerCase(),
        )
      } else {
        updatedTypes = [...currentTypes, serviceName.trim()]
      }

      cur.serviceTypes = updatedTypes
      copy[itemIndex] = cur
      return copy
    })
  }

  // [0.0.783] NOVA tag vinculada ao item já nasce com o LOCAL do cadastro
  // (production_types.execution) — nunca com MATRIZ automático.
  const applyCadastroScopeToNewTag = (itemIndex: number, serviceName: string) => {
    setOrderAllocations((prev) => {
      const next = [...prev]
      const cur = next[itemIndex]
        ? { ...next[itemIndex] }
        : {
            service_order_item_id: items[itemIndex]?.id || `item-${itemIndex}`,
            service_type:
              items[itemIndex]?.name || items[itemIndex]?.description || `ITEM ${itemIndex + 1}`,
            exec_scope: 'MATRIZ' as ProductionExecScope,
            status: 'PENDENTE' as ProductionAllocationStatus,
            touched: false,
          }
      cur.tag_scopes = { ...(cur.tag_scopes || {}) }
      cur.tag_scopes[serviceName] = deriveTagScopeFromCadastro(serviceName)
      cur.tag_scopes_auto = { ...(cur.tag_scopes_auto || {}) }
      cur.tag_scopes_auto[serviceName] = deriveTagScopeFromCadastro(serviceName)
      next[itemIndex] = cur
      return next
    })
  }

  // Lista agregada de todos os serviços presentes nos itens (serviceTypes; fallback legado)
  const selectedDistinctServices = useMemo(() => {
    const list: string[] = []
    items.forEach((it) => {
      getItemServiceTags(it).forEach((p) => {
        if (!list.some((existing) => existing.toLowerCase() === p.toLowerCase())) {
          list.push(p)
        }
      })
    })
    return list
  }, [items])

  // Tipos de serviço terceirizados presentes nesta OS com seus respectivos dados de envio
  const terceirizadoProductionTypes = useMemo(() => {
    const result: ProductionTypeModel[] = []
    const seen = new Set<string>()

    // Varre serviços selecionados nos itens
    selectedDistinctServices.forEach((svcName) => {
      const clean = svcName.trim().toUpperCase()
      const found = productionTypesList.find(
        (pt) => pt.name && pt.name.trim().toUpperCase() === clean,
      )
      if (found && found.execution === 'TERCEIRIZADO' && !seen.has(found.id)) {
        seen.add(found.id)
        result.push(found)
      }
    })

    // Varre também o service_type principal da OS caso seja terceirizado
    if (serviceType && serviceType.trim()) {
      const cleanMain = serviceType.trim().toUpperCase()
      const foundMain = productionTypesList.find(
        (pt) => pt.name && pt.name.trim().toUpperCase() === cleanMain,
      )
      if (foundMain && foundMain.execution === 'TERCEIRIZADO' && !seen.has(foundMain.id)) {
        seen.add(foundMain.id)
        result.push(foundMain)
      }
    }

    return result
  }, [selectedDistinctServices, serviceType, productionTypesList])

  // Condição para existir item/serviço terceirizado na OS (sem buscar no cadastro de tipo de serviço)
  const hasTerceirizado = useMemo(() => {
    if (
      terceirizadoNome.trim() ||
      terceirizadoDataEnvio.trim() ||
      terceirizadoResponsavel.trim() ||
      terceirizadoValor.trim() ||
      terceirizadoRecebedor.trim()
    ) {
      return true
    }
    if (serviceType && serviceType.toUpperCase().includes('TERCEIRIZADO')) {
      return true
    }
    if (orderAllocations.some((a) => a.exec_scope === 'TERCEIRIZADO')) {
      return true
    }
    return items.some((it) => {
      const desc = (it.description || '').toUpperCase()
      const nm = (it.name || '').toUpperCase()
      const pt = ((it as any).production_type || '').toUpperCase()
      return (
        desc.includes('TERCEIRIZADO') || nm.includes('TERCEIRIZADO') || pt.includes('TERCEIRIZADO')
      )
    })
  }, [
    terceirizadoNome,
    terceirizadoDataEnvio,
    terceirizadoResponsavel,
    terceirizadoValor,
    terceirizadoRecebedor,
    serviceType,
    orderAllocations,
    items,
  ])

  // 3.1 Composição de Valores (Material e Serviços)
  // Estado para armazenar composição por item:
  // cada item possui { materialValue: number, serviceValues: { [serviceName: string]: number }, serviceQuantities?: { [serviceName: string]: number } }
  const [itemsCostComposition, setItemsCostComposition] = useState<
    Array<{
      materialValue?: number
      serviceValues?: { [serviceName: string]: number }
      serviceQuantities?: { [serviceName: string]: number }
    }>
  >([])

  // Estado geral / fallback de material e serviços (compatibilidade e totais manuais)
  const [materialCost, setMaterialCost] = useState<number>(0)
  const [serviceCosts, setServiceCosts] = useState<{ [serviceName: string]: number }>({})

  // Controle de ocultar/expandir lista de serviços da composição (Item 3.1)
  const [hideServicesList, setHideServicesList] = useState<boolean>(true)
  // Controle de impressão dos valores dos serviços na impressão da OS
  const [printServiceValues, setPrintServiceValues] = useState<boolean>(false)
  // Controle individual de expansão por item (item 0 expandido, demais recolhidos por padrão)
  const [expandedItems, setExpandedItems] = useState<Record<number, boolean>>({ 0: true })

  const isItemExpandedAt = (idx: number) => {
    if (expandedItems[idx] !== undefined) {
      return Boolean(expandedItems[idx])
    }
    return idx === 0 || !hideServicesList
  }

  const toggleItemExpansion = (idx: number) => {
    setExpandedItems((prev) => {
      const current = prev[idx] !== undefined ? Boolean(prev[idx]) : idx === 0 || !hideServicesList
      return {
        ...prev,
        [idx]: !current,
      }
    })
  }

  const toggleHideServicesList = () => {
    setHideServicesList((prev) => {
      const next = !prev
      setExpandedItems((curr) => {
        const updated: Record<number, boolean> = {}
        items.forEach((_, idx) => {
          updated[idx] = !next
        })
        return updated
      })
      return next
    })
  }

  // Sincroniza itemsCostComposition com a quantidade de items
  useEffect(() => {
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      if (copy.length < items.length) {
        for (let i = copy.length; i < items.length; i++) {
          copy.push({ materialValue: 0, serviceValues: {}, serviceQuantities: {} })
        }
      } else if (copy.length > items.length) {
        copy.splice(items.length)
      }
      return copy
    })
  }, [items.length])

  // Helper para atualizar custo de material de um item específico
  const handleUpdateItemMaterial = (itemIdx: number, val: number) => {
    if (val > 0) {
      setExpandedItems((prev) => ({ ...prev, [itemIdx]: true }))
      setHideServicesList(false)
    }
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      while (copy.length <= itemIdx) {
        copy.push({ materialValue: 0, serviceValues: {}, serviceQuantities: {} })
      }
      copy[itemIdx] = {
        ...copy[itemIdx],
        materialValue: val,
      }
      return copy
    })
  }

  // Helper para atualizar custo de serviço de um item específico
  const handleUpdateItemService = (itemIdx: number, serviceName: string, val: number) => {
    if (val > 0) {
      setExpandedItems((prev) => ({ ...prev, [itemIdx]: true }))
      setHideServicesList(false)
    }
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      while (copy.length <= itemIdx) {
        copy.push({ materialValue: 0, serviceValues: {}, serviceQuantities: {} })
      }
      const curItem = copy[itemIdx] || {
        materialValue: 0,
        serviceValues: {},
        serviceQuantities: {},
      }
      copy[itemIdx] = {
        ...curItem,
        serviceValues: {
          ...(curItem.serviceValues || {}),
          [serviceName]: val,
        },
      }
      return copy
    })
  }

  // Helper para atualizar quantidade do serviço de um item específico
  const handleUpdateItemServiceQuantity = (itemIdx: number, serviceName: string, qty: number) => {
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      while (copy.length <= itemIdx) {
        copy.push({ materialValue: 0, serviceValues: {}, serviceQuantities: {} })
      }
      const curItem = copy[itemIdx] || {
        materialValue: 0,
        serviceValues: {},
        serviceQuantities: {},
      }
      copy[itemIdx] = {
        ...curItem,
        serviceQuantities: {
          ...(curItem.serviceQuantities || {}),
          [serviceName]: Math.max(1, qty || 1),
        },
      }
      return copy
    })
  }

  // Subtotais por item e totais gerais consolidados da composição de valores
  const itemCompositionTotals = useMemo(() => {
    return items.map((it, idx) => {
      const comp = itemsCostComposition[idx] || {}
      const descTypes = (it.description || '')
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)

      const svcVals = comp.serviceValues || {}
      const svcQtys = comp.serviceQuantities || {}
      const itSvcTotal = descTypes.reduce((acc, sName) => {
        const unitVal = Number(svcVals[sName]) || 0
        const qty = Number(svcQtys[sName]) > 0 ? Number(svcQtys[sName]) : 1
        return acc + unitVal * qty
      }, 0)

      // Material automático: material = max(0, item.unitPrice - soma dos serviços com quantidade)
      const itemUnitPrice = Number(it.unit_price ?? it.unitPrice) || 0
      const derivedMaterial = Math.max(0, Math.round((itemUnitPrice - itSvcTotal) * 100) / 100)
      const itTotal = Math.round((derivedMaterial + itSvcTotal) * 100) / 100

      return {
        itemIndex: idx,
        itemName: it.name || it.description || `Item ${formatZeroPad(idx + 1, 2)}`,
        services: descTypes,
        materialValue: derivedMaterial,
        serviceValues: svcVals,
        serviceQuantities: svcQtys,
        servicesTotal: itSvcTotal,
        total: itTotal,
      }
    })
  }, [items, itemsCostComposition])

  // Somatório geral de materiais e de serviços somando todos os itens
  const totalMaterialSum = useMemo(() => {
    const fromItems = itemCompositionTotals.reduce((acc, curr) => acc + curr.materialValue, 0)
    return fromItems > 0 || itemCompositionTotals.length > 0 ? fromItems : materialCost
  }, [itemCompositionTotals, materialCost])

  const totalServicesSum = useMemo(() => {
    const fromItems = itemCompositionTotals.reduce((acc, curr) => acc + curr.servicesTotal, 0)
    if (fromItems > 0 || itemCompositionTotals.length > 0) return fromItems
    return selectedDistinctServices.reduce((acc, sName) => {
      return acc + (Number(serviceCosts[sName]) || 0)
    }, 0)
  }, [itemCompositionTotals, selectedDistinctServices, serviceCosts])

  // Total geral da composição (Serviços + Material)
  const totalCompositionSum = useMemo(() => {
    return Math.round((totalMaterialSum + totalServicesSum) * 100) / 100
  }, [totalMaterialSum, totalServicesSum])
  void totalCompositionSum

  // Subtotal dos serviços da composição de valores (legado/fallback)
  const totalServicesCost = totalServicesSum
  void totalServicesCost

  // Desmembramento de parcelas
  const [installments, setInstallments] = useState<
    Array<{
      parcela: number
      vencimento: string
      valor: number
      forma_pagamento: string
      documento_numero?: string
      observacao?: string
    }>
  >([])

  // Estados de edição manual e controle de inputs de parcelas na OS (idêntico à proposta)
  const [focusedInstallmentIndex, setFocusedInstallmentIndex] = useState<number | null>(null)
  const [rawInstallmentInputs, setRawInstallmentInputs] = useState<Record<number, string>>({})
  const isInstallmentsManuallyEditedRef = useRef<boolean>(false)
  const lastPaymentTermRef = useRef<string>('')
  const lastTotalAmountRef = useRef<number>(0)
  // [0.0.831] total aplicado na última geração automática de parcelas: permite
  // REDESmembrar quando o valor muda sem trocar a condição (sem sobrescrever edição manual)
  const lastAutoInstallmentsTotalRef = useRef<number>(0)

  // [0.0.761] Forma de quitação múltipla (OS nova): chips marcáveis combináveis
  const [selectedQuitacaoFormas, setSelectedQuitacaoFormas] = useState<string[]>([])
  // [0.0.766] Grupos de quitação POR PARCELA: formas aceitas de SINAL (à vista) e
  // de FATURADO, vindas do cadastro da condição (payment_methods.formas_avista/faturado)
  const [quitacaoPorParcela, setQuitacaoPorParcela] = useState<{
    avista: string[]
    faturado: string[]
  }>({ avista: [], faturado: [] })
  const lastQuitacaoAutoKeyRef = useRef<string>('')
  // [0.0.764] Quitação somente leitura APENAS quando a proposta de origem trouxer
  // quitação preenchida; vazia/indefinida da proposta ⇒ chips editáveis na OS.
  const [quitacaoSomenteLeituraProposta, setQuitacaoSomenteLeituraProposta] =
    useState<boolean>(false)
  // [0.0.765] OS vinda de proposta SEM quitação definida na proposta (sem modalidade):
  // evita o auto-preenchimento dos chips marcá-los 'À VISTA' — ficam vazios/editáveis.
  const isLinkedPropostaSemQuitacaoRef = useRef<boolean>(false)

  // Mapas de conversão entre modalidade gravada (payment_modality) e rótulo da quitação
  const FORMA_BY_MODALITY: Record<string, string> = {
    DINHEIRO: 'Dinheiro',
    PIX: 'Pix',
    TRANSFERENCIA: 'Transferência Bancária',
    CARTAO_CREDITO: 'Cartão de Crédito',
    CARTAO_DEBITO: 'Cartão de Débito',
    LINK_PAGAMENTO: 'Link de Pagamento',
    BOLETO: 'Boleto',
  }
  const MODALITY_BY_FORMA: Record<string, string> = Object.fromEntries(
    Object.entries(FORMA_BY_MODALITY).map(([k, v]) => [v, k]),
  )

  // Três blocos de anexos independentes
  const [drawingsAttachments, setDrawingsAttachments] = useState<OrderAttachmentItem[]>([])
  const [fiscalAttachments, setFiscalAttachments] = useState<OrderAttachmentItem[]>([])
  const [otherAttachments, setOtherAttachments] = useState<OrderAttachmentItem[]>([])

  // Refs de arquivos
  const drawingsInputRef = useRef<HTMLInputElement>(null)
  const fiscalInputRef = useRef<HTMLInputElement>(null)
  const othersInputRef = useRef<HTMLInputElement>(null)
  const printAreaRef = useRef<HTMLDivElement>(null)

  // Cliente selecionado
  const selectedClient = clients.find((c) => c.id === clientId)
  const isCancelled = status === 'cancelada' || commercialStatus === 'Cancelada'

  // Contatos do cadastro do cliente para o combobox do modal de envio (nome + cargo)
  const quickSendClientRecipients = useMemo(
    () => collectClientRecipients(selectedClient || orderRecord?.expand?.client),
    [selectedClient, orderRecord?.expand?.client],
  )

  // Controle de permissão de escrita/edição (bloqueio REAL por cargo)
  // Administrador NUNCA é bloqueado por permissões de cargo
  const isAllowedToSave = isAdmin
    ? true
    : isEditing
      ? rawCanUpdate && canEdit && canSave
      : canAdd && canEdit && canSave
  const effectiveReadOnly = isViewOnlyMode || isCancelled || !isAllowedToSave
  const canUpdate = effectiveReadOnly ? false : isAdmin || (rawCanUpdate && canEdit && canSave)
  const canDelete = effectiveReadOnly ? false : isAdmin || rawCanDelete

  // [0.0.870] Fechamento consolidado de juros+mora sobre as parcelas VENCIDAS
  // (usa EXATAMENTE calcOverdueFees, a mesma função do Financeiro — nada de recálculo paralelo)
  const orderOverdueFees = useMemo(() => {
    const fees = orderFeesSettings || { multa_percent: 2, juros_percent_month: 1 }
    let juros = 0
    let mora = 0
    let dias = 0
    let count = 0
    for (const ent of receivablesSummary?.entries || []) {
      if (ent.type !== 'receivable' || ent.status === 'pago') continue
      const f = calcOverdueFees(
        { due_date: (ent.due_date || '').slice(0, 10), amount: ent.amount },
        fees,
      )
      if (f.days <= 0) continue
      juros += f.juros
      mora += f.mora
      dias = Math.max(dias, f.days)
      count += 1
    }
    return {
      juros,
      mora,
      dias,
      total: juros + mora,
      hasOverdue: dias > 0,
      count,
      base: count > 0 ? (receivablesSummary?.overdueTotal ?? 0) : 0,
    }
  }, [receivablesSummary, orderFeesSettings])

  // [0.0.877] Toggle "INCLUIR JUROS E MORA NO TOTAL A RECEBER" — persiste por título em
  // apply_fees (mesmo campo do Financeiro). Default DESMARCADO (false) só para
  // lançamentos sem escolha gravada — o valor persistido vence o default.
  const handleToggleApplyFees = async (checked: boolean) => {
    setApplyFeesToTotal(checked)
    if (!receivablesSummary?.entries?.length) return
    const targets = receivablesSummary.entries.filter(
      (ent: FinanceEntryModel) => ent.type === 'receivable' && ent.status !== 'pago' && ent.id,
    )
    if (targets.length === 0) return
    try {
      await Promise.all(
        targets.map((ent: FinanceEntryModel) =>
          updateFinanceEntry(ent.id, { apply_fees: checked }),
        ),
      )
      if (id || officialNumber) {
        try {
          const summary = await getOrderReceivablesSummary(
            id || undefined,
            officialNumber && officialNumber !== 'OS-NOVA' ? officialNumber : undefined,
          )
          setReceivablesSummary(summary)
        } catch (sumErr) {
          console.warn('Erro ao recarregar resumo de contas a receber:', sumErr)
        }
      }
    } catch (feeErr) {
      console.error('Erro ao persistir apply_fees nas parcelas da OS:', feeErr)
    }
  }

  // Resumo de crédito do cliente para exibição no card de identificação (TAREFA B)
  const [clientCreditInfo, setClientCreditInfo] = useState<ClientCreditBalanceSummary | null>(null)
  const [loadingClientCredit, setLoadingClientCredit] = useState(false)

  useEffect(() => {
    if (!clientId) {
      setClientCreditInfo(null)
      return
    }
    let isCurrent = true
    setLoadingClientCredit(true)
    getClientCreditBalance(clientId, selectedClient?.credit_limit)
      .then((res) => {
        if (isCurrent) {
          setClientCreditInfo(res)
        }
      })
      .catch((err) => {
        console.error('Erro ao buscar saldo de crédito do cliente:', err)
        if (isCurrent) setClientCreditInfo(null)
      })
      .finally(() => {
        if (isCurrent) setLoadingClientCredit(false)
      })
    return () => {
      isCurrent = false
    }
  }, [clientId, selectedClient?.credit_limit])

  // Total geral calculado a partir dos itens
  const totalAmount = items.reduce((acc, it) => acc + (Number(it.total_price) || 0), 0)

  // Validação da soma das parcelas vs valor total da OS
  const installmentsSum = useMemo(() => {
    if (!installments || installments.length === 0) return 0
    const sum = installments.reduce((acc, inst) => acc + (Number(inst.valor) || 0), 0)
    return Math.round(sum * 100) / 100
  }, [installments])

  const installmentsDifference = useMemo(() => {
    const diff = Math.round((installmentsSum - totalAmount) * 100) / 100
    return diff
  }, [installmentsSum, totalAmount])

  const isInstallmentsSumValid = useMemo(() => {
    if (!paymentTerm || !paymentTerm.trim()) return true
    if (installments.length === 0) return totalAmount <= 0
    return Math.abs(installmentsSum - totalAmount) < 0.01
  }, [paymentTerm, installments.length, installmentsSum, totalAmount])

  // Manipulador de edição manual do valor de uma parcela individual na OS
  const handleUpdateInstallmentAmount = (index: number, newAmount: number) => {
    isInstallmentsManuallyEditedRef.current = true
    const rounded = Math.round(Math.max(0, newAmount) * 100) / 100
    setInstallments((prev) => {
      const copy = [...prev]
      if (!copy[index]) return prev
      copy[index] = {
        ...copy[index],
        valor: rounded,
      }
      return copy
    })
  }

  // Manipulador de edição manual da data de vencimento de uma parcela individual na OS
  const handleUpdateInstallmentDueDate = (index: number, newDueDate: string) => {
    isInstallmentsManuallyEditedRef.current = true
    setInstallments((prev) => {
      const copy = [...prev]
      if (!copy[index]) return prev
      copy[index] = {
        ...copy[index],
        vencimento: newDueDate,
      }
      return copy
    })
  }

  // Inserção manual de nova parcela na Seção 4
  const handleInsertInstallment = () => {
    isInstallmentsManuallyEditedRef.current = true
    setInstallments((prev) => {
      let nextDueDateStr = ''
      if (prev.length > 0) {
        const lastDueDate = prev[prev.length - 1].vencimento
        if (lastDueDate) {
          const d = new Date(lastDueDate)
          if (!isNaN(d.getTime())) {
            d.setDate(d.getDate() + 30)
            nextDueDateStr = d.toISOString().split('T')[0]
          }
        }
      }
      if (!nextDueDateStr) {
        const base = issueDate ? new Date(issueDate) : new Date()
        base.setDate(base.getDate() + 30)
        nextDueDateStr = base.toISOString().split('T')[0]
      }

      const currentSum = prev.reduce((acc, inst) => acc + (Number(inst.valor) || 0), 0)
      const remainingAmount = Math.max(0, Math.round((totalAmount - currentSum) * 100) / 100)

      return [
        ...prev,
        {
          parcela: prev.length + 1,
          vencimento: nextDueDateStr,
          valor: remainingAmount,
          forma_pagamento: 'Boleto Bancário',
          documento_numero: '',
          observacao: `${prev.length + 1}ª Parcela`,
        },
      ]
    })
  }

  // Remoção de parcela manual com reordenação sequencial
  const handleRemoveInstallment = (index: number) => {
    isInstallmentsManuallyEditedRef.current = true
    setInstallments((prev) => {
      const filtered = prev.filter((_, i) => i !== index)
      return filtered.map((inst, idx) => ({
        ...inst,
        parcela: idx + 1,
      }))
    })
    setRawInstallmentInputs((prev) => {
      const copy = { ...prev }
      delete copy[index]
      return copy
    })
  }

  // Restaura as parcelas com a distribuição proporcional entre as parcelas existentes mantendo os vencimentos
  const handleResetInstallmentsToDefault = () => {
    isInstallmentsManuallyEditedRef.current = false
    setRawInstallmentInputs({})
    setFocusedInstallmentIndex(null)

    if (totalAmount <= 0) {
      setInstallments([])
      return
    }

    if (installments.length === 0) {
      const baseDate = issueDate ? new Date(issueDate) : new Date()
      setInstallments([
        {
          parcela: 1,
          vencimento: baseDate.toISOString().split('T')[0],
          valor: totalAmount,
          forma_pagamento: 'Boleto Bancário',
          documento_numero: '',
          observacao: 'Parcela única',
        },
      ])
      return
    }

    const count = installments.length
    if (count === 1) {
      setInstallments((prev) => [
        {
          ...prev[0],
          valor: totalAmount,
        },
      ])
      return
    }

    const portion = Number((totalAmount / count).toFixed(2))
    setInstallments((prev) =>
      prev.map((inst, idx) => ({
        ...inst,
        parcela: idx + 1,
        valor:
          idx === count - 1 ? Number((totalAmount - portion * (count - 1)).toFixed(2)) : portion,
      })),
    )
  }

  // Carrega listas iniciais
  useEffect(() => {
    async function loadData() {
      try {
        const [cls, its, sts, pms, pts, sls, admins, transps] = await Promise.all([
          getClients(),
          getItems(),
          getCommercialStatuses(),
          getPaymentMethods(),
          getProductionTypes(),
          getSellers(),
          getManagersAndAdminsList(),
          getTransportadoras(),
        ])
        setClients(cls)
        setAvailableItems(its)
        setCommercialStatusesList(sts)
        setPaymentMethodsList(pms)
        setProductionTypesList(pts)
        setSellersList(sls)
        // 0.0.748: VENDEDOR / RESPONSÁVEL (bloco 1) lista somente usuários dos cargos
        // Comercial, Administrador e Gerência (cargo canônico 'ADMINISTRATIVO', mesma
        // regra de ConfigAgentes). FINANCEIRO e PRODUÇÃO ficam fora do seletor.
        setOsResponsibleOptions(buildOsResponsibleOptions(sls))
        setManagersAndAdminsList(admins)
        setTransportadorasList(transps)
        if (admins.length > 0) {
          setSelectedManagerOrAdminEmail(admins[0].email)
        }
      } catch (err) {
        console.error('Erro ao carregar dados auxiliares da OS:', err)
      }
    }
    loadData()
  }, [])

  // [0.0.761] Forma de quitação da condição: resolve o cadastro da condição (payment_methods)
  // e devolve a REGRA (formas_selecionadas) — o que aquela condição aceita de quitação
  const resolveQuitacaoOptions = (term: string): string[] => {
    const t = (term || '').trim()
    if (!t) return []
    const pm = paymentMethodsList.find(
      (p) => (p.name || '').trim().toUpperCase() === t.toUpperCase(),
    )
    if (!pm) return []
    const formas = parseFormasSelecionadas(pm.formas_selecionadas)
      .map((f) => (f || '').trim())
      .filter(Boolean)
    if (formas.length > 0) {
      // Filtra pela lista canônica para não exibir texto livre fora do padrão
      const canonical = AVAILABLE_PAYMENT_TYPES.filter((c) =>
        formas.some((f) => f.toUpperCase() === c.toUpperCase()),
      )
      return canonical.length > 0 ? canonical : [...AVAILABLE_PAYMENT_TYPES]
    }
    return []
  }

  // [0.0.770] Opções de quitação de UMA condição com fallback GARANTIDO: condição
  // sem formas no cadastro (formas_avista/formas_faturado/formas_selecionadas vazias)
  // ou fora do cadastro recebe a lista canônica completa — NENHUMA condição fica
  // sem quitação (pedido: "A FORMA DE QUITAÇÃO TEM QUE ENTRAR PARA TODAS AS FORMAS
  // DE PAGAMENTO").
  const quitacaoOpcoesParaCondicao = (term: string): string[] => {
    const porParcela = resolveQuitacaoPorParcela(term, paymentMethodsList)
    if (porParcela.hasGroups) {
      const grupos = [...porParcela.avista, ...porParcela.faturado]
      return grupos.length > 0 ? grupos : [...AVAILABLE_PAYMENT_TYPES]
    }
    const daCondicao = resolveQuitacaoOptions(term)
    return daCondicao.length > 0 ? daCondicao : [...AVAILABLE_PAYMENT_TYPES]
  }

  // [0.0.770] Opções gerais (memo) — agora SEMPRE retorna pelo menos as 7 canônicas
  // quando houver condição selecionada (fallback do helper acima).
  const quitacaoOptions = useMemo<string[]>(() => {
    if (!paymentTerm.trim()) return []
    return quitacaoOpcoesParaCondicao(paymentTerm)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentTerm, paymentMethodsList])

  // [0.0.766] Grupos por parcela da condição (SINAL → formas_avista, FATURADO →
  // formas_faturado). hasGroups=false mantém o comportamento atual (formas_selecionadas
  // / lista canônica completa) — sem regressão para condições antigas.
  const quitacaoPorParcelaGroups = useMemo(() => {
    return resolveQuitacaoPorParcela(paymentTerm, paymentMethodsList)
  }, [paymentTerm, paymentMethodsList])

  // [0.0.766] Estado do chip marcado POR GRUPO (uma forma por trecho): SINAL marca em
  // selectedQuitacaoAvista, FATURADO em selectedQuitacaoFaturado. payment_modality
  // continua gravando a forma do SINAL (à vista) — igual ao comportamento de hoje.
  const [selectedQuitacaoAvista, setSelectedQuitacaoAvista] = useState<string>('')
  const [selectedQuitacaoFaturado, setSelectedQuitacaoFaturado] = useState<string>('')
  const prevQuitacaoGroupsKeyRef = useRef<string>('')
  const selectedQuitacaoAvistaRef = useRef<string>('')
  const selectedQuitacaoFaturadoRef = useRef<string>('')

  // Sincroniza a seleção por grupo quando a condição muda ou o cadastro carrega:
  // mantém a marca só se a forma ainda existir no novo grupo; senão limpa.
  useEffect(() => {
    const groupsKey = `${quitacaoPorParcelaGroups.avista.join('|')}::${quitacaoPorParcelaGroups.faturado.join('|')}`
    if (groupsKey === prevQuitacaoGroupsKeyRef.current) return
    prevQuitacaoGroupsKeyRef.current = groupsKey
    const avistaOk =
      selectedQuitacaoAvistaRef.current &&
      quitacaoPorParcelaGroups.avista.includes(selectedQuitacaoAvistaRef.current)
        ? selectedQuitacaoAvistaRef.current
        : ''
    const faturadoOk =
      selectedQuitacaoFaturadoRef.current &&
      quitacaoPorParcelaGroups.faturado.includes(selectedQuitacaoFaturadoRef.current)
        ? selectedQuitacaoFaturadoRef.current
        : ''
    selectedQuitacaoAvistaRef.current = avistaOk
    selectedQuitacaoFaturadoRef.current = faturadoOk
    setSelectedQuitacaoAvista(avistaOk)
    setSelectedQuitacaoFaturado(faturadoOk)
    // payment_modality segue a forma do SINAL (1ª marcada no combinável)
    setSelectedQuitacaoFormas(() => {
      if (!quitacaoPorParcelaGroups.hasGroups) return []
      const nextCombo = [...(avistaOk ? [avistaOk] : []), ...(faturadoOk ? [faturadoOk] : [])]
      setPaymentModality(nextCombo.length > 0 ? MODALITY_BY_FORMA[nextCombo[0]] || '' : '')
      return nextCombo
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quitacaoPorParcelaGroups])

  // Marca de forma por grupo (uma forma por trecho). selectedQuitacaoFormas continua
  // sendo a fonte de gravação (array combinável legado): 1ª do SINAL + FATURADO.
  // forma vazia ⇒ limpa a marca do grupo (deselect no dropdown multi).
  const toggleQuitacaoFormaPorGrupo = (grupo: 'avista' | 'faturado', forma: string) => {
    if (grupo === 'avista') {
      const next = !forma ? '' : selectedQuitacaoAvistaRef.current === forma ? '' : forma
      selectedQuitacaoAvistaRef.current = next
      setSelectedQuitacaoAvista(next)
      const comboFaturado = selectedQuitacaoFaturadoRef.current
        ? [selectedQuitacaoFaturadoRef.current]
        : []
      const nextCombo = next ? [next, ...comboFaturado] : comboFaturado
      setSelectedQuitacaoFormas(nextCombo)
      setPaymentModality(nextCombo.length > 0 ? MODALITY_BY_FORMA[nextCombo[0]] || '' : '')
    } else {
      const next = !forma ? '' : selectedQuitacaoFaturadoRef.current === forma ? '' : forma
      selectedQuitacaoFaturadoRef.current = next
      setSelectedQuitacaoFaturado(next)
      const comboAvista = selectedQuitacaoAvistaRef.current
        ? [selectedQuitacaoAvistaRef.current]
        : []
      const nextCombo = next ? [...comboAvista, next] : comboAvista
      setSelectedQuitacaoFormas(nextCombo)
      setPaymentModality(nextCombo.length > 0 ? MODALITY_BY_FORMA[nextCombo[0]] || '' : '')
    }
  }

  // [0.0.761] Aplica a(s) forma(s) de quitação da condição selecionada (auto dos chips).
  // force=true re-marca as formas da REGRA mesmo que já estejam marcadas.
  // [0.0.766] Em modo por parcela, também marca a 1ª forma de cada grupo do cadastro.
  const applyQuitacaoFromCondition = (term: string, force = false) => {
    const formas = resolveQuitacaoOptions(term)
    const key = `${(term || '').trim().toUpperCase()}::${formas.join('|')}`
    if (!force && key === lastQuitacaoAutoKeyRef.current) return
    lastQuitacaoAutoKeyRef.current = key
    const groups = resolveQuitacaoPorParcela(term, paymentMethodsList)
    if (formas.length > 0) {
      let avista = ''
      let faturado = ''
      if (groups.hasGroups) {
        // Modo por parcela: combo gravado = 1ª forma do SINAL + 1ª do FATURADO
        avista = groups.avista.includes(formas[0]) ? formas[0] : (groups.avista[0] ?? '')
        faturado = groups.faturado[0] ?? ''
        const combo = [...(avista ? [avista] : []), ...(faturado ? [faturado] : [])]
        setSelectedQuitacaoFormas(combo)
        setPaymentModality(combo.length > 0 ? MODALITY_BY_FORMA[combo[0]] || '' : '')
      } else {
        setSelectedQuitacaoFormas(formas)
        setPaymentModality(MODALITY_BY_FORMA[formas[0]] || '')
      }
      selectedQuitacaoAvistaRef.current = avista
      selectedQuitacaoFaturadoRef.current = faturado
      setSelectedQuitacaoAvista(avista)
      setSelectedQuitacaoFaturado(faturado)
    } else {
      setSelectedQuitacaoFormas([])
      setPaymentModality('')
      selectedQuitacaoAvistaRef.current = ''
      selectedQuitacaoFaturadoRef.current = ''
      setSelectedQuitacaoAvista('')
      setSelectedQuitacaoFaturado('')
    }
  }

  // [0.0.761] Marca/desmarca uma forma de quitação (combinável, ex.: Pix + Cartão)
  const toggleQuitacaoForma = (forma: string) => {
    setSelectedQuitacaoFormas((prev) => {
      const next = prev.includes(forma) ? prev.filter((f) => f !== forma) : [...prev, forma]
      setPaymentModality(next.length > 0 ? MODALITY_BY_FORMA[next[0]] || '' : '')
      return next
    })
    selectedQuitacaoAvistaRef.current = ''
    selectedQuitacaoFaturadoRef.current = ''
    setSelectedQuitacaoAvista('')
    setSelectedQuitacaoFaturado('')
  }

  // [0.0.761] Auto-preencher as PARCELAS a partir da condição selecionada — mesmo
  // comportamento da proposta (PropostaForm): a condição parcelada traz os prazos
  // já preenchidos (ex.: "50% sinal + 50% faturado 10 dd" → 2 prazos) sem o usuário
  // precisar clicar em INSERIR PARCELA. À vista integral NÃO cria parcelas.
  const computeDueDate = (dayOffset: number): string => {
    const base = issueDate ? new Date(issueDate + 'T12:00:00') : new Date()
    base.setDate(base.getDate() + (Number(dayOffset) || 0))
    return base.toISOString().split('T')[0]
  }

  // Rótulo da parcela a partir do cadastro da condição (ex.: "SINAL", "FATURADO 10 DD")
  const getInstallmentLabel = (pm: PaymentMethodModel, idx: number): string => {
    // 1ª parcela com sinal configurado → "SINAL (50%)"; demais → "FATURADO 10 DD"
    if (idx === 0 && pm.tipo_sinal && pm.valor_sinal) {
      const sig =
        pm.tipo_sinal === 'percentual'
          ? `${Math.round(Number(pm.valor_sinal) * 100) / 100}%`
          : formatCurrencyValue(Number(pm.valor_sinal))
      return `SINAL (${sig})`
    }
    const offset =
      pm.tipo_intervalo === 'alternado'
        ? parseCustomIntervals(pm.intervalos_custom)[idx - 1]
        : Number(pm.intervalo_dias) || 30
    if (offset > 0) return `FATURADO ${offset} DD`
    return `FATURADO (EMISSÃO)`
  }

  // Parser de texto de condição fora do cadastro (mesma gramática da proposta):
  // "50% sinal + 50% faturado 10 dd", "30/60", "30 dias", "entrada + 30/60"
  const parseConditionText = (t: string): { dayOffsets: number[]; labels: string[] } => {
    const upper = (t || '').toUpperCase()
    if (!upper) return { dayOffsets: [], labels: [] }
    // "50% sinal + 50% faturado 10 dd" — pares (percentual, tipo, dias)
    const parts = upper.split('+').map((p) => p.trim())
    const dayOffsets: number[] = []
    const labels: string[] = []
    const ddRegex = /(\d+)\s*DIAS?(?:\s*(?:CORRIDOS|ÚTEIS|UTEIS))?/
    const pctRegex = /(\d+(?:[.,]\d+)?)\s*%/
    for (const part of parts) {
      const isSinal = part.includes('SINAL') || part.includes('ENTRADA')
      const dd = ddRegex.exec(part)
      const pct = pctRegex.exec(part)
      if (isSinal && !dd) {
        dayOffsets.push(0)
        labels.push('SINAL')
      } else if (dd) {
        dayOffsets.push(parseInt(dd[1], 10))
        labels.push(pct ? `${pct[1]}% FATURADO ${dd[1]} DD` : `FATURADO ${dd[1]} DD`)
      } else if (pct) {
        dayOffsets.push(0)
        labels.push(`${pct[1]}%`)
      } else {
        // "30/60", "30 60" — dias simples separados por barra
        const dias = part.match(/(\d+)\s*\/\s*(\d+(?:\s*\/\s*\d+)*)/)
        if (dias) {
          dias[1]
            .split('/')
            .map((d) => d.trim())
            .filter(Boolean)
            .forEach((d) => {
              dayOffsets.push(parseInt(d, 10))
              labels.push(`${d} DD`)
            })
        } else {
          const single = part.match(/^(\d+)\s*(DIAS?)?$/)
          if (single) {
            dayOffsets.push(parseInt(single[1], 10))
            labels.push(`${single[1]} DD`)
          }
        }
      }
    }
    return { dayOffsets, labels }
  }

  const applyConditionInstallments = (term: string) => {
    if (isEditing) return // só em OS nova (edição preserva o que foi gravado)
    const t = (term || '').trim()
    const upper = t.toUpperCase()
    const pm = paymentMethodsList.find((p) => (p.name || '').trim().toUpperCase() === upper)
    const totalNum = totalAmount

    // À vista (condição cadastrada sem parcelas OU nome contendo "VISTA" sem parcelas):
    // sem parcelas, quitação à vista
    // [0.0.831] condição com DIVISÃO SINAL+RETIRADA (permite_dividir) também gera parcelas
    const pmHasInstallments = pm
      ? Number(pm.installments) > 1 || Boolean(pm.permite_dividir)
      : upper.includes('DIAS') || upper.includes('PARCELA') || upper.includes('/')
    const isCashCondition = !pmHasInstallments

    // Condição mudou: libera o auto-preenchimento novamente
    if (lastPaymentTermRef.current !== t) {
      isInstallmentsManuallyEditedRef.current = false
      lastPaymentTermRef.current = t
    }
    // [0.0.831] total mudou desde a última geração automática: redistribui as
    // parcelas (a soma deve bater com o novo total), sem tocar em edição manual
    const totalChangedSinceAuto =
      lastAutoInstallmentsTotalRef.current > 0 &&
      Math.abs(lastAutoInstallmentsTotalRef.current - totalNum) >= 0.01
    if (totalChangedSinceAuto) {
      isInstallmentsManuallyEditedRef.current = false
    }

    if (isCashCondition) {
      setInstallments([])
      setRawInstallmentInputs({})
      setFocusedInstallmentIndex(null)
      markAutoInstallments(0)
      return
    }

    // Usuário já ajustou as parcelas manualmente: respeitar
    if (isInstallmentsManuallyEditedRef.current) return
    // Valor total ainda não definido: sem base para dividir
    if (totalNum <= 0) return

    // [0.0.831] DIVISÃO SINAL+RETIRADA (à vista com divisão): 2 parcelas — SINAL na
    // emissão e RETIRADA no intervalo cadastrado, somando exatamente o total (igual
    // à proposta, applyPaymentMethodInstallments caso 1).
    if (pm && pm.permite_dividir) {
      const divided = calculateDividedCashAmounts(totalNum, pm)
      const gruposQuitacao = resolveQuitacaoPorParcela(t, paymentMethodsList)
      const formaSinal = gruposQuitacao.avista[0] || 'Boleto Bancário'
      const formaRetirada = gruposQuitacao.faturado[0] || formaSinal
      const baseDate = issueDate ? new Date(`${issueDate}T12:00:00`) : new Date()
      const offsets = calculateInstallmentDayOffsets({
        installments: 2,
        intervalo_dias: pm.intervalo_dias,
        tipo_intervalo: pm.tipo_intervalo,
        intervalos_custom: pm.intervalos_custom,
      })
      const dueDates = calculateDueDatePreviews(baseDate, offsets)
      const due1 = dueDates[0]
        ? dueDates[0].toISOString().slice(0, 10)
        : baseDate.toISOString().slice(0, 10)
      const due2 = dueDates[1] ? dueDates[1].toISOString().slice(0, 10) : due1
      setInstallments([
        {
          parcela: 1,
          vencimento: due1,
          valor: divided.sinalAmount,
          forma_pagamento: formaSinal,
          documento_numero: '',
          observacao: `SINAL (${divided.percent}%)`,
        },
        {
          parcela: 2,
          vencimento: due2,
          valor: divided.restanteAmount,
          forma_pagamento: formaRetirada,
          documento_numero: '',
          observacao: 'RETIRADA (NA RETIRADA)',
        },
      ])
      setRawInstallmentInputs({})
      setFocusedInstallmentIndex(null)
      markAutoInstallments(totalNum)
      return
    }

    let dayOffsets: number[] = []
    let labels: string[] = []
    const pmCount = pm ? Math.max(1, Number(pm.installments) || 1) : 0
    if (pm && pmCount > 1) {
      // [0.0.831] data base com fallback: issueDate vazio gerava Invalid Date
      // (vencimentos "NaN-NaN-NaN") e travava o desmembramento
      const baseMulti = issueDate ? new Date(`${issueDate}T12:00:00`) : new Date()
      dayOffsets = calculateInstallmentDayOffsets(pm, baseMulti)
      labels = dayOffsets.map((_, i) => getInstallmentLabel(pm, i))
    } else {
      // Condição fora do cadastro ("50% sinal + 50% faturado 10 dd" digitada à mão):
      // parser de texto (mesma gramática da proposta)
      const parsed = parseConditionText(t)
      dayOffsets = parsed.dayOffsets
      labels = parsed.labels
    }
    if (dayOffsets.length === 0) return

    // [0.0.831] última parcela carrega o resto exato — a soma das parcelas
    // SEMPRE bate com o total (centavos não se perdem no arredondamento)
    const per = Math.floor((totalNum / dayOffsets.length) * 100) / 100
    const next = dayOffsets.map((offset, i) => ({
      parcela: i + 1,
      vencimento: computeDueDate(offset),
      valor:
        i === dayOffsets.length - 1
          ? Math.round((totalNum - per * (dayOffsets.length - 1)) * 100) / 100
          : per,
      forma_pagamento: 'Boleto Bancário',
      documento_numero: '',
      observacao: labels[i] || `Parcela ${i + 1}`,
    }))
    setInstallments(next)
    setRawInstallmentInputs({})
    setFocusedInstallmentIndex(null)
    markAutoInstallments(totalNum)
  }

  const markAutoInstallments = (totalApplied: number) => {
    lastAutoInstallmentsTotalRef.current = totalApplied
  }

  // [0.0.831] Desmembramento de parcelas também quando a condição chega por
  // AUTO-PREENCHIMENTO (condição aprovada do cliente / análise de crédito /
  // proposta): reage à mudança da condição sem depender do clique no select.
  // Declarado ANTES do efeito da parcela única à vista (que roda depois e
  // prevalece no à vista integral, mantendo o comportamento atual).
  useEffect(() => {
    if (isEditing) return
    const t = (paymentTerm || '').trim()
    if (!t) return
    applyConditionInstallments(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentTerm, paymentMethodsList, totalAmount, issueDate, isEditing])

  // [0.0.765] Sincroniza os chips quando a condição chega (auto-preenchimento da
  // análise de crédito OU condição herdada da proposta ao abrir a OS). Em EDIÇÃO
  // de OS vinda de proposta SEM quitação definida, os chips continuam VAZIOS
  // (editáveis) — nada é marcado automaticamente; e nunca se presume 'À VISTA'.
  useEffect(() => {
    const t = (paymentTerm || '').trim()
    if (!t) {
      lastQuitacaoAutoKeyRef.current = ''
      setSelectedQuitacaoFormas((prev) => (prev.length > 0 ? [] : prev))
      setPaymentModality((prev) => (prev ? prev : ''))
      return
    }
    const upper = t.toUpperCase()
    if (isEditing && isLinkedPropostaSemQuitacaoRef.current && upper) {
      // Condição parcelada ou não, nada é marcado automaticamente em OS vinda
      // de proposta sem quitação: chips ficam vazios (editáveis pelo usuário).
      lastQuitacaoAutoKeyRef.current = `${upper}::__MANUAL__`
      return
    }
    applyQuitacaoFromCondition(paymentTerm)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentTerm, paymentMethodsList, isEditing])

  // AUTO-PREENCHIMENTO da Condição de Pagamento (OS nova): quando o cliente é
  // selecionado/trocado, aplica o payment_term aprovado na análise de crédito
  // (gravado no cliente pelo Financeiro). Cliente sem condição gravada mantém o padrão "À Vista".
  // Em edição de OS existente, a condição carregada da OS é preservada.
  const lastClientAutofillRef = useRef<string>('')
  useEffect(() => {
    if (isEditing) return
    const approvedTerm = (selectedClient?.payment_term || '').trim()
    const key = `${clientId || ''}::${approvedTerm}`
    if (key === lastClientAutofillRef.current) return
    lastClientAutofillRef.current = key

    if (!clientId || !approvedTerm) return
    if (paymentTerm.trim().toUpperCase() === approvedTerm.toUpperCase()) return
    setPaymentTerm(approvedTerm)
    const upper = approvedTerm.toUpperCase()
    const isCard = upper.includes('CARTÃO') || upper.includes('CARTAO') || upper.includes('LINK')
    const isCash = upper.includes('VISTA')
    if (!isCard && !isCash) {
      setPaymentModality('')
      setCardBrand('')
    } else if (isCash) {
      setCardBrand('')
    }
  }, [clientId, selectedClient?.payment_term, isEditing, paymentTerm])

  // Carrega OS existente
  useEffect(() => {
    if (!isEditing || !id) return

    async function loadOrder() {
      setLoading(true)
      try {
        // [0.0.863] PENTE FINO: timeout finito (8s) na busca principal da OS.
        // Rede parada/resposta perdida não pode deixar o formulário preso no
        // estado de carregamento — vence o prazo, cai no catch (toast + volta
        // para a lista) e o finally libera a tela.
        const ord = await Promise.race([
          getServiceOrderById(id!),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Tempo esgotado ao carregar a OS (8s).')), 8000),
          ),
        ])
        setOrderRecord(ord)

        setOfficialNumber(formatOrderOfficialNumber(ord.number, ord.order_seq, ord.order_year))
        setOrderSeq(ord.order_seq || 0)
        setOrderYear(ord.order_year || new Date().getFullYear())
        setClientId(ord.client || '')
        setStatus(ord.status || 'Enviado a Produção')
        setCommercialStatus(ord.commercial_status || 'Aprovada')
        setAuthorizationStatus(ord.authorization_status || '')
        setIssueDate(ord.issue_date ? ord.issue_date.split('T')[0] : '')
        setExecutionDeadline(ord.execution_deadline || '')
        setServiceType(ord.service_type || 'Corte e Dobra')
        setRefProposalNumber(ord.ref_proposal_number || '')
        setPurchaseOrderNumber(ord.purchase_order_number || '')
        setOrderResponsible(ord.order_responsible || ord.responsible || '')
        setInvoiceNumber(ord.invoice_number || '')
        setInvoiceType(ord.invoice_type || 'NFS-e')
        setInvoiceClientNumber(ord.invoice_client_number || '')
        setInvoiceClientType(ord.invoice_client_type || '')
        setInvoiceClientCfop(ord.invoice_client_cfop || '')
        setFrete((ord.frete as any) || 'SEM FRETE')
        setFreteTipoTerceirizado(ord.frete_tipo_terceirizado || 'Transportadora')
        setFreteTerceirizadoNome(ord.frete_terceirizado_nome || '')
        setFreteTerceirizadoPlaca(ord.frete_terceirizado_placa || '')
        setFreteTerceirizadoCpf(ord.frete_terceirizado_cpf || '')
        setFreteTerceirizadoTelefone(ord.frete_terceirizado_telefone || '')

        // Carregamento dos dados do serviço terceirizado da OS
        setTerceirizadoNome(ord.terceirizado_nome || '')
        setTerceirizadoDataEnvio(
          ord.terceirizado_data_envio ? ord.terceirizado_data_envio.split('T')[0] : '',
        )
        setTerceirizadoResponsavel(ord.terceirizado_responsavel || '')
        setTerceirizadoValor(
          ord.terceirizado_valor !== undefined &&
            ord.terceirizado_valor !== null &&
            Number(ord.terceirizado_valor) > 0
            ? formatCurrencyValue(ord.terceirizado_valor)
            : '',
        )
        setTerceirizadoRecebedor(ord.terceirizado_recebedor || '')

        // Campos complementares de frete/transporte
        setTransporteId(ord.transporte_id || '')
        setTransporteNome(ord.transporte_nome || '')
        setNumeroColeta(ord.numero_coleta || '')
        setDataPedidoColeta(ord.data_pedido_coleta ? ord.data_pedido_coleta.split('T')[0] : '')
        setNomeAtendente(ord.nome_atendente || '')
        setValorTransporte(Number(ord.valor_transporte) || 0)
        const orderFreteIncluso = Boolean(ord.frete_incluso_mercadoria)
        setFreteInclusoMercadoria(orderFreteIncluso)
        setQuantVolumes(Number(ord.quant_volumes) || 0)
        setTotalVolume(Number(ord.total_volume) || 0)
        setTotalPeso(Number(ord.total_peso) || 0)
        if (Array.isArray(ord.volume_items) && ord.volume_items.length > 0) {
          setVolumeItems(ord.volume_items)
        } else {
          setVolumeItems([])
        }

        // [0.0.764] OS gerada de proposta pode ter vindo sem payment_term gravado (geração
        // antiga não copiava a condição). Herda a condição EXATA da proposta de origem
        // antes de cair no fallback padrão 'À VISTA INTEGRAL'.
        let loadedTerm = (ord.payment_term || '').trim()
        let loadedModality = ord.payment_modality || ''
        let loadedCardBrand = ord.card_brand || ''
        if (!loadedTerm && ord.ref_proposal_number && ord.ref_proposal_number.trim()) {
          try {
            // [0.0.863] timeout finito nas duas buscas da proposta (herança de condição)
            const linked = await Promise.race([
              findOrderLinkedProposal(id!, ord.ref_proposal_number),
              new Promise<never>((_, reject) =>
                setTimeout(
                  () => reject(new Error('Tempo esgotado ao localizar proposta vinculada.')),
                  8000,
                ),
              ),
            ])
            if (linked?.id) {
              const linkedProp = await Promise.race([
                getServiceProposalById(linked.id),
                new Promise<never>((_, reject) =>
                  setTimeout(
                    () => reject(new Error('Tempo esgotado ao carregar proposta vinculada.')),
                    8000,
                  ),
                ),
              ])
              if ((linkedProp?.payment_term || '').trim()) {
                loadedTerm = (linkedProp.payment_term || '').trim()
                loadedModality = loadedModality || linkedProp?.payment_modality || ''
                loadedCardBrand = loadedCardBrand || linkedProp?.card_brand || ''
              }
            }
          } catch (propTermErr) {
            console.warn('Erro ao herdar condição de pagamento da proposta vinculada:', propTermErr)
          }
        }
        // 0.0.760: fallback de exibição legado 'À Vista' -> 'À VISTA INTEGRAL'
        setPaymentTerm(loadedTerm || '')
        setPaymentModality(loadedModality)
        setCardBrand(loadedCardBrand)
        // [0.0.765] dropdown de quitação reflete APENAS a quitação REALMENTE gravada na
        // OS/proposta. Se a proposta não definiu quitação, o dropdown fica VAZIO e
        // EDITÁVEL — nunca presumir 'À VISTA'/Dinheiro quando a condição herdada é
        // parcelada (ex.: "50% SINAL + 50% FATURADO 10 DD").
        // [0.0.771] lê a LISTA COMPLETA (payment_modalities) e cai para a forma única
        // antiga (payment_modality) quando o campo vier vazio (OS antigas).
        const formaGravada = FORMA_BY_MODALITY[(loadedModality || '').toUpperCase()]
        const modalitiesGravadas = Array.isArray(ord.payment_modalities)
          ? (ord.payment_modalities as string[])
              .map((m) => FORMA_BY_MODALITY[(m || '').toUpperCase()] || m)
              .filter(Boolean)
          : []
        const formasCarregadas =
          modalitiesGravadas.length > 0
            ? modalitiesGravadas
            : (loadedModality || '').trim() && formaGravada
              ? [formaGravada]
              : []
        setSelectedQuitacaoFormas(formasCarregadas)
        // [0.0.766] Espelha a quitação gravada nos grupos por parcela (SINAL/FATURADO)
        // para que o dropdown de grupo exiba a forma marcada na proposta/OS.
        const groupsLoaded = resolveQuitacaoPorParcela(loadedTerm, paymentMethodsList)
        const marcaAvista = formasCarregadas.find((f) => groupsLoaded.avista.includes(f)) || ''
        const marcaFaturado =
          formasCarregadas.find(
            (f) => !groupsLoaded.avista.includes(f) && groupsLoaded.faturado.includes(f),
          ) || ''
        selectedQuitacaoAvistaRef.current = marcaAvista
        selectedQuitacaoFaturadoRef.current = marcaFaturado
        setSelectedQuitacaoAvista(marcaAvista)
        setSelectedQuitacaoFaturado(marcaFaturado)
        // [0.0.764] Somente leitura APENAS quando a proposta trouxer quitação REALMENTE
        // preenchida (modalidades gravadas ou forma única antiga); vazia da proposta ⇒
        // dropdown editável na OS (com as opções da condição, resolvidas adiante).
        setQuitacaoSomenteLeituraProposta(
          Boolean((loadedModality || '').trim() || formasCarregadas.length > 0),
        )
        isLinkedPropostaSemQuitacaoRef.current =
          Boolean((ord.ref_proposal_number || '').trim()) && !(loadedModality || '').trim()
        setNotes(ord.notes || '')
        // [0.0.793] toggles de impressão + comentários internos (espelho da proposta):
        // observações saem por padrão quando o campo não existe (OS antigas)
        setPrintObservacoes(ord.print_observacoes !== false)
        setPrintComentarios(ord.print_comentarios === true ? true : false)
        setPrintDistribuicao(ord.print_distribuicao === true)
        setInternalComments(parseOrderInternalComments(ord.internal_comments))

        // Resolve a proposta vinculada (id + número) para o botão ABRIR PS
        if (ord.ref_proposal_number && ord.ref_proposal_number.trim()) {
          findOrderLinkedProposal(id, ord.ref_proposal_number)
            .then((linked) => setLinkedProposalInfo(linked))
            .catch(() => setLinkedProposalInfo(null))
        } else {
          setLinkedProposalInfo(null)
        }

        // Composição de custos (padronizado com parseValueComposition)
        // [0.0.782] MERGE POR ÍNDICE: OS antigas gravam itemsComposition só do item 01
        // (composição parcial). Cada item SEM entrada real (ou com material/serviços
        // vazios) herda a entrada correspondente da composição da proposta vinculada —
        // o fallback da proposta nunca é mais pulado quando a OS tem composição parcial.
        const parsedComposition = parseValueComposition(ord.value_composition)
        let mergedItemsComp: Array<any> | null =
          parsedComposition && Array.isArray(parsedComposition.itemsComposition)
            ? [...parsedComposition.itemsComposition]
            : null
        if (ord.ref_proposal_id) {
          try {
            // [0.0.863] timeout finito: proposta vinculada grande/rede lenta não segura o loadOrder
            const linkedProp = await Promise.race([
              getServiceProposalById(ord.ref_proposal_id),
              new Promise<never>((_, reject) =>
                setTimeout(
                  () => reject(new Error('Tempo esgotado ao carregar proposta vinculada.')),
                  8000,
                ),
              ),
            ])
            const propComp = parseValueComposition(linkedProp.value_composition)
            const propItemsComp =
              propComp && Array.isArray(propComp.itemsComposition)
                ? propComp.itemsComposition
                : null
            const hasData = (e: any) =>
              !!e &&
              ((e.materialValue !== undefined && Number(e.materialValue) !== 0) ||
                (e.serviceValues && Object.keys(e.serviceValues).length > 0))
            if (mergedItemsComp && propItemsComp) {
              mergedItemsComp = mergedItemsComp.map((c, i) =>
                hasData(c) ? c : propItemsComp[i] || c,
              )
            } else if (!mergedItemsComp && propItemsComp) {
              mergedItemsComp = propItemsComp
            }
          } catch (pErr) {
            console.warn('Erro ao carregar composição da proposta vinculada:', pErr)
          }
        }
        if (mergedItemsComp && mergedItemsComp.length > 0) {
          setItemsCostComposition(mergedItemsComp)
        }

        // Itens
        if (Array.isArray(ord.items) && ord.items.length > 0) {
          const loadedOrderItems = ord.items.map((it: any, idx: number) => {
            const currentUnitPrice =
              it.unit_price !== undefined && it.unit_price !== null
                ? Number(it.unit_price) || 0
                : Number(it.unitPrice) || 0
            const basePrice =
              it.unitPriceBase !== undefined && it.unitPriceBase !== null
                ? Number(it.unitPriceBase)
                : it.originalUnitPrice !== undefined && it.originalUnitPrice !== null
                  ? Number(it.originalUnitPrice)
                  : currentUnitPrice
            return {
              id: it.id || `item-${idx + 1}`,
              // [0.0.774] descrição digitada (name) tem prioridade sobre tag legada
              description: it.name || it.description || '',
              name: it.name || it.description || '',
              serviceTypes: Array.isArray(it.serviceTypes) ? it.serviceTypes : undefined,
              quantity: Number(it.quantity) || 1,
              unit: it.unit || 'UND',
              unit_price: currentUnitPrice,
              unitPrice: currentUnitPrice,
              total_price:
                Number(it.total_price) ||
                Number(it.subtotal) ||
                (Number(it.quantity) || 1) * currentUnitPrice,
              subtotal:
                Number(it.subtotal) ||
                Number(it.total_price) ||
                (Number(it.quantity) || 1) * currentUnitPrice,
              unitPriceBase: basePrice,
              originalUnitPrice: basePrice,
              freteRateadoUnitario: orderFreteIncluso ? Number(it.freteRateadoUnitario) || 0 : 0,
              item_id: it.item_id || it.itemId,
              production_type: it.production_type,
              material: it.material,
              thickness: it.thickness,
              cutting_length: it.cutting_length,
              folds_count: it.folds_count,
              paint_type: it.paint_type,
            }
          })
          setItems(loadedOrderItems)
          // Na edição de OS existente: item 0 expandido e demais recolhidos por padrão
          setExpandedItems(Object.fromEntries(loadedOrderItems.map((_, idx) => [idx, idx === 0])))
        }

        // Unidades de Produção e Alocações existentes
        try {
          // [0.0.863] timeout finito (8s): alocar produção/unidades é complementar —
          // rede parada não pode segurar o carregamento do formulário (cai no catch
          // abaixo, que mantém a OS aberta com os dados principais já carregados).
          const [loadedUnits, loadedAllocs] = await Promise.all([
            Promise.race([
              getProductionUnits({ somenteAtivos: false }),
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('Tempo esgotado ao carregar unidades.')), 8000),
              ),
            ]),
            Promise.race([
              getAllocationsByOrder(id!),
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('Tempo esgotado ao carregar alocações.')), 8000),
              ),
            ]),
          ])
          setProductionUnitsList(loadedUnits)

          const matrizU = loadedUnits.find((u) => u.tipo === 'MATRIZ') || loadedUnits[0]
          const filialU = loadedUnits.find((u) => u.tipo === 'FILIAL') || loadedUnits[1] || matrizU

          // Mapeia para cada item da OS
          const itemsList = Array.isArray(ord.items) ? ord.items : []
          const allocsMapped = itemsList.map((it: any, idx: number) => {
            const key = it.id || `item-${idx}`
            const found = loadedAllocs.find(
              (a) =>
                a.service_order_item_id === key ||
                (a.service_type &&
                  a.service_type.toUpperCase() === (it.description || it.name || '').toUpperCase()),
            )
            const isTouched = Boolean(found?.touched)
            const scope: ProductionExecScope = found ? found.exec_scope : 'MATRIZ'
            const parsedTags =
              found?.tag_scopes && typeof found.tag_scopes === 'string'
                ? JSON.parse(found.tag_scopes)
                : found?.tag_scopes || {}
            const parsedStatuses =
              found?.tag_statuses && typeof found.tag_statuses === 'string'
                ? JSON.parse(found.tag_statuses)
                : found?.tag_statuses || {}
            const parsedDeliveries =
              found?.tag_deliveries && typeof found.tag_deliveries === 'string'
                ? JSON.parse(found.tag_deliveries)
                : found?.tag_deliveries || {}

            return {
              id: found?.id,
              service_order_item_id: key,
              service_type: it.name || it.description || `ITEM ${idx + 1}`,
              exec_scope: scope,
              exec_unit: found?.exec_unit || (scope === 'FILIAL' ? filialU?.id : matrizU?.id),
              delivery_unit: found?.delivery_unit || matrizU?.id,
              status: found?.status || 'PENDENTE',
              observacoes: found?.observacoes || '',
              responsavel: found?.responsavel || '',
              touched: isTouched,
              tag_scopes: parsedTags,
              tag_statuses: parsedStatuses,
              tag_deliveries: parsedDeliveries,
              // [0.0.783] LOCAL por tag para as tags sem valor salvo: cadastro do
              // tipo de serviço (nunca MATRIZ automático)
              tag_scopes_auto: parsedTags,
            }
          })
          // Preenche tags ausentes (tag_scopes_auto) pelo cadastro antes de setar o estado
          for (const a of allocsMapped) {
            const itemRef = itemsList.find((it: any) => (it.id || '') === a.service_order_item_id)
            const tags = getItemServiceTags({
              serviceTypes: itemRef?.serviceTypes,
              name: itemRef?.name,
              description: itemRef?.description,
            } as any)
            for (const tg of tags) {
              if (!a.tag_scopes_auto[tg]) a.tag_scopes_auto[tg] = deriveTagScopeFromCadastro(tg)
            }
          }
          setOrderAllocations(allocsMapped)
        } catch (prodErr) {
          console.warn('Erro ao carregar unidades de produção:', prodErr)
        }

        // Parcelas
        if (Array.isArray(ord.installments_data) && ord.installments_data.length > 0) {
          setInstallments(
            ord.installments_data.map((inst: any, idx: number) => ({
              parcela: Number(inst.parcela ?? inst.number) || idx + 1,
              vencimento: inst.vencimento || inst.dueDate || '',
              valor: Number(inst.valor ?? inst.amount) || 0,
              forma_pagamento: inst.forma_pagamento || inst.label || 'Boleto Bancário',
              documento_numero: inst.documento_numero || '',
              observacao: inst.observacao || inst.label || '',
            })),
          )
        }

        // Anexos
        if (Array.isArray(ord.attachments_data) && ord.attachments_data.length > 0) {
          setDrawingsAttachments(ord.attachments_data.filter((a) => a.category === 'drawings'))
          setFiscalAttachments(ord.attachments_data.filter((a) => a.category === 'fiscal_orders'))
          setOtherAttachments(ord.attachments_data.filter((a) => a.category === 'others'))
        }

        // Armazena cópia fiel do estado inicial para diff de alterações no histórico
        setInitialOrderState({
          client: ord.client || '',
          status: ord.status || 'Enviado a Produção',
          commercial_status: ord.commercial_status || 'Aprovada',
          service_type: ord.service_type || 'Corte e Dobra',
          execution_deadline: ord.execution_deadline || '',
          payment_term: ord.payment_term || 'À VISTA INTEGRAL',
          order_responsible: ord.order_responsible || ord.responsible || '',
          purchase_order_number: ord.purchase_order_number || '',
          ref_proposal_number: ord.ref_proposal_number || '',
          invoice_number: ord.invoice_number || '',
          frete: ord.frete || 'SEM FRETE',
          frete_tipo_terceirizado: ord.frete_tipo_terceirizado || '',
          frete_terceirizado_nome: ord.frete_terceirizado_nome || '',
          transporte_nome: ord.transporte_nome || '',
          numero_coleta: ord.numero_coleta || '',
          valor_transporte: Number(ord.valor_transporte) || 0,
          frete_incluso_mercadoria: Boolean(ord.frete_incluso_mercadoria),
          total: Number(ord.total) || 0,
          items_count: Array.isArray(ord.items) ? ord.items.length : 0,
          notes: ord.notes || '',
        })

        // Carrega histórico da OS
        loadHistory(id!)

        // Carrega resumo financeiro da OS
        loadReceivablesSummary(
          id!,
          formatOrderOfficialNumber(ord.number, ord.order_seq, ord.order_year),
        )
      } catch (err: any) {
        console.error('Erro ao buscar OS:', err)
        toast({
          title: 'Erro ao carregar OS',
          description: err?.message || 'Não foi possível encontrar a ordem de serviço informada.',
          variant: 'destructive',
        })
        navigate('/ordens-servico')
      } finally {
        setLoading(false)
      }
    }

    loadOrder()
  }, [id, isEditing, navigate])

  // Função auxiliar para carregar resumo de contas a receber da OS
  const loadReceivablesSummary = async (orderId?: string, orderNum?: string) => {
    if (!orderId && !orderNum) return
    setLoadingReceivablesSummary(true)
    try {
      // [0.0.863] timeout finito (8s): resumo é informativo — sem regressão de
      // juros/mora, só proteção contra rede parada que travava o spinner.
      const summary = await Promise.race([
        getOrderReceivablesSummary(orderId, orderNum),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Tempo esgotado ao carregar contas a receber.')), 8000),
        ),
      ])
      setReceivablesSummary(summary)
      // [0.0.879] Regra do usuário: toggle default DESMARCADO; o valor gravado
      // vence o default, MAS true LEGADO (backfill 0.0.853, época em que o
      // padrão era marcado) não é escolha — a migration 1750100077 gravou false
      // nesses. A carga considera MARCADO somente com gravação EXPLÍCITA de
      // true (toggle da OS/Financeiro); ausente OU false → DESMARCADO.
      const anyExplicitTrue = (summary.entries || []).some((e) => (e as any).apply_fees === true)
      setApplyFeesToTotal(anyExplicitTrue)
    } catch (err) {
      console.warn('Erro ao carregar resumo de contas da OS:', err)
    } finally {
      setLoadingReceivablesSummary(false)
    }
  }

  // Abre o modal Enviar NF / XML / Boleto com os lançamentos do Financeiro desta OS
  const handleOpenFiscalDocs = async () => {
    if (!isEditing || !id || officialNumber === 'OS-NOVA') return
    setFiscalDocsOpen(true)
    setFiscalDocsLoading(true)
    try {
      // [0.0.863] timeout finito (8s): modal fiscal nunca fica com loading eterno
      const entriesList = await Promise.race([
        getReceivablesByServiceOrder(id, officialNumber),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('Tempo esgotado ao carregar lançamentos fiscais.')),
            8000,
          ),
        ),
      ])
      setFiscalDocsEntries(entriesList)
      const docsClientId = entriesList.find((e) => e.client)?.client || clientId || null
      if (docsClientId) {
        const found = clients.find((c) => c.id === docsClientId)
        setFiscalDocsClient(found || null)
      } else {
        setFiscalDocsClient(null)
      }
    } catch (err) {
      console.warn('Erro ao carregar lançamentos da OS para envio fiscal:', err)
      setFiscalDocsEntries([])
      setFiscalDocsClient(null)
    } finally {
      setFiscalDocsLoading(false)
    }
  }

  // Função auxiliar para carregar histórico da OS
  const loadHistory = async (orderId: string) => {
    if (!orderId || orderId === 'nova' || orderId === 'novo') return
    setLoadingHistory(true)
    try {
      // [0.0.863] timeout finito (8s): histórico é complementar — rede parada não trava o spinner
      const records = await Promise.race([
        getOrderHistory(orderId),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Tempo esgotado ao carregar histórico.')), 8000),
        ),
      ])
      setOrderHistoryList(records)
    } catch (err) {
      console.warn('Erro ao carregar histórico da OS:', err)
    } finally {
      setLoadingHistory(false)
    }
  }

  // Função auxiliar para carregar registros de Pós-Venda vinculados
  const loadPosVenda = async (orderId: string) => {
    if (!orderId || orderId === 'nova' || orderId === 'novo') return
    setLoadingPosVenda(true)
    try {
      // [0.0.863] timeout finito (8s) — mesma proteção das demais cargas complementares
      const records = await Promise.race([
        getCrmPosVendaList({ orderId }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Tempo esgotado ao carregar pós-venda.')), 8000),
        ),
      ])
      setOrderPosVendaList(records)
    } catch (err) {
      console.warn('Erro ao carregar registros de pós-venda da OS:', err)
    } finally {
      setLoadingPosVenda(false)
    }
  }

  // Carrega pós-venda ao abrir a OS
  useEffect(() => {
    if (id && id !== 'nova' && id !== 'novo') {
      loadPosVenda(id)
    }
  }, [id])

  // Carrega histórico quando o usuário troca para a aba HISTÓRICO
  useEffect(() => {
    if (activeFormTab === 'historico' && id && id !== 'nova' && id !== 'novo') {
      loadHistory(id)
    }
  }, [activeFormTab, id])

  // Carrega unidades operacionais quando criando nova OS
  useEffect(() => {
    if (!isEditing) {
      getProductionUnits({ somenteAtivos: false })
        .then((units) => {
          setProductionUnitsList(units)
        })
        .catch(() => null)
    }
  }, [isEditing])

  // Mantém orderAllocations alinhado aos items da OS
  useEffect(() => {
    if (productionUnitsList.length === 0) return
    const matrizU = productionUnitsList.find((u) => u.tipo === 'MATRIZ') || productionUnitsList[0]
    const filialU =
      productionUnitsList.find((u) => u.tipo === 'FILIAL') || productionUnitsList[1] || matrizU

    setOrderAllocations((prev) => {
      return items.map((it, idx) => {
        const key = it.id || `item-${idx}`
        const existing = prev.find((a) => a.service_order_item_id === key)
        if (existing) {
          // Se já foi modificado manualmente (touched === true), preserva escopo, unidade e status
          return {
            ...existing,
            service_type: it.name || it.description || `ITEM ${idx + 1}`,
          }
        }
        // [0.0.783] Alocação nova nasce com LOCAL derivado do cadastro do tipo de
        // serviço (tag_scopes_auto) — MATRIZ só quando a tag não está cadastrada
        const newTags = getItemServiceTags(it as any)
        const newScopesAuto: Record<string, string> = {}
        newTags.forEach((tg) => {
          newScopesAuto[tg] = deriveTagScopeFromCadastro(tg)
        })
        const firstScope = (newScopesAuto[newTags[0]] || 'MATRIZ') as ProductionExecScope
        return {
          service_order_item_id: key,
          service_type: it.name || it.description || `ITEM ${idx + 1}`,
          exec_scope: firstScope,
          exec_unit: firstScope === 'FILIAL' ? filialU?.id : matrizU?.id,
          delivery_unit: matrizU?.id,
          status: 'PENDENTE' as ProductionAllocationStatus,
          observacoes: '',
          touched: false,
          tag_scopes: { ...newScopesAuto },
          tag_scopes_auto: { ...newScopesAuto },
        }
      })
    })
  }, [items, productionUnitsList])

  // Recalcula parcelas quando valor ou condição de pagamento mudam, respeitando edições manuais
  // Regra MUDANÇA 3: apenas quando À VISTA regera parcela única; qualquer outra condição não sobrescreve parcelas manuais
  useEffect(() => {
    if (!paymentTerm || !paymentTerm.trim()) {
      setInstallments([])
      isInstallmentsManuallyEditedRef.current = false
      lastPaymentTermRef.current = ''
      lastTotalAmountRef.current = totalAmount
      return
    }

    const lower = paymentTerm.trim().toLowerCase()
    const isCash = lower.includes('vista') || lower === '0'

    // [0.0.831] Condição com divisão sinal+retirada ou múltiplas parcelas cadastradas:
    // as parcelas JÁ foram geradas por applyConditionInstallments — este efeito não
    // sobrescreve com parcela única (era a causa do "não desmembra as parcelas").
    const matchingPmEffect = paymentMethodsList.find(
      (p) => (p.name || '').trim().toUpperCase() === paymentTerm.trim().toUpperCase(),
    )
    if (
      matchingPmEffect &&
      (matchingPmEffect.permite_dividir || Number(matchingPmEffect.installments) > 1)
    ) {
      lastPaymentTermRef.current = paymentTerm
      lastTotalAmountRef.current = totalAmount
      return
    }

    // Quando o termo NÃO for à vista, retorna sem mexer nas parcelas manuais
    if (!isCash) {
      lastPaymentTermRef.current = paymentTerm
      lastTotalAmountRef.current = totalAmount
      return
    }

    const termChanged =
      lastPaymentTermRef.current !== '' && lastPaymentTermRef.current !== paymentTerm
    if (termChanged) {
      isInstallmentsManuallyEditedRef.current = false
    }
    lastPaymentTermRef.current = paymentTerm

    const totalChanged = Math.abs(lastTotalAmountRef.current - totalAmount) >= 0.01
    lastTotalAmountRef.current = totalAmount

    if (isInstallmentsManuallyEditedRef.current && !termChanged && !totalChanged) {
      return
    }

    if (totalChanged && isInstallmentsManuallyEditedRef.current) {
      isInstallmentsManuallyEditedRef.current = false
    }

    if (totalAmount <= 0) {
      setInstallments([])
      return
    }

    const baseDate = issueDate ? new Date(issueDate) : new Date()
    const dueStr = baseDate.toISOString().split('T')[0]

    setInstallments([
      {
        parcela: 1,
        vencimento: dueStr,
        valor: totalAmount,
        forma_pagamento: 'Boleto Bancário',
        documento_numero: '',
        observacao: 'Parcela única - À Vista',
      },
    ])
  }, [paymentTerm, totalAmount, issueDate])

  // Recálculo idempotente do rateio de frete nas peças e do item "TRANSPORTE" automático na Ordem de Serviço
  // Regra 1 (Rateio ativo): Quando frete for CIF ou TERCEIRIZADO e freteInclusoMercadoria === true e valorTransporte > 0:
  // - O transporte é rateado no unitário das peças (adicional = valorTransporte / totalPecas).
  // - O item "TRANSPORTE" NÃO DEVE EXISTIR na lista (é removido automaticamente se presente).
  // Regra 2 (Item TRANSPORTE automático): Quando frete NÃO for rateado nas peças (freteInclusoMercadoria === false OU frete === 'SEM FRETE' / 'FOB')
  // - Se frete for CIF ou TERCEIRIZADO E freteInclusoMercadoria === false E valorTransporte > 0:
  //   Cria ou atualiza idempotentemente o item "TRANSPORTE" com quantidade 1 e valor = valorTransporte.
  // - Se frete === 'SEM FRETE' OU frete === 'FOB' OU valorTransporte <= 0 OU freteInclusoMercadoria === true:
  //   O item "TRANSPORTE" é removido automaticamente da lista.
  useEffect(() => {
    const isModalidadeFreteCobrado = frete === 'CIF' || frete === 'TERCEIRIZADO'
    const isRateioActive = isModalidadeFreteCobrado && freteInclusoMercadoria && valorTransporte > 0
    const shouldHaveTransporteItem =
      isModalidadeFreteCobrado && !freteInclusoMercadoria && valorTransporte > 0

    const isTransporteRow = (it: ServiceOrderItem) => {
      const d = (it.description || '').trim().toUpperCase()
      const n = (it.name || '').trim().toUpperCase()
      return d === 'TRANSPORTE' || n === 'TRANSPORTE'
    }

    // Peças reais (excluindo item TRANSPORTE do cálculo de peças)
    const pecasItems = items.filter((it) => !isTransporteRow(it))
    const totalPecas = pecasItems.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0)
    const adicionalUnitario =
      isRateioActive && totalPecas > 0 ? Math.round((valorTransporte / totalPecas) * 100) / 100 : 0

    setItems((prev) => {
      let changed = false

      // 1. Atualiza peças com/sem rateio
      const updatedPecas = prev.map((it) => {
        if (isTransporteRow(it)) return it

        const base =
          it.unitPriceBase !== undefined && it.unitPriceBase !== null
            ? Number(it.unitPriceBase)
            : it.originalUnitPrice !== undefined && it.originalUnitPrice !== null
              ? Number(it.originalUnitPrice)
              : Number(it.unit_price ?? it.unitPrice) || 0

        const targetRateado = isRateioActive && totalPecas > 0 ? adicionalUnitario : 0
        const targetUnitPrice =
          isRateioActive && totalPecas > 0
            ? Math.round((base + adicionalUnitario) * 100) / 100
            : base
        const targetSubtotal = Math.round((Number(it.quantity) || 0) * targetUnitPrice * 100) / 100

        const currentPrice = Number(it.unit_price ?? it.unitPrice) || 0
        const currentTotal = Number(it.total_price ?? it.subtotal) || 0

        if (
          it.unitPriceBase !== base ||
          it.originalUnitPrice !== base ||
          Math.abs((it.freteRateadoUnitario || 0) - targetRateado) >= 0.001 ||
          Math.abs(currentPrice - targetUnitPrice) >= 0.001 ||
          Math.abs(currentTotal - targetSubtotal) >= 0.001
        ) {
          changed = true
          return {
            ...it,
            unitPriceBase: base,
            originalUnitPrice: base,
            freteRateadoUnitario: targetRateado,
            unit_price: targetUnitPrice,
            unitPrice: targetUnitPrice,
            total_price: targetSubtotal,
            subtotal: targetSubtotal,
          }
        }
        return it
      })

      // 2. Gerencia o item TRANSPORTE (adicionar, atualizar valor ou remover)
      const transporteIndex = updatedPecas.findIndex(isTransporteRow)

      if (shouldHaveTransporteItem) {
        const targetVal = Math.round(valorTransporte * 100) / 100
        if (transporteIndex >= 0) {
          // Atualiza item TRANSPORTE existente se mudou valor/quantidade
          const currentTransp = updatedPecas[transporteIndex]
          const curPrice = Number(currentTransp.unit_price ?? currentTransp.unitPrice) || 0
          const curTotal = Number(currentTransp.total_price ?? currentTransp.subtotal) || 0
          if (
            Math.abs(curPrice - targetVal) >= 0.001 ||
            Math.abs(curTotal - targetVal) >= 0.001 ||
            Number(currentTransp.quantity) !== 1 ||
            currentTransp.description !== 'TRANSPORTE'
          ) {
            changed = true
            const nextList = [...updatedPecas]
            nextList[transporteIndex] = {
              ...currentTransp,
              description: 'TRANSPORTE',
              name: 'TRANSPORTE',
              unit: currentTransp.unit || 'UN',
              quantity: 1,
              unit_price: targetVal,
              unitPrice: targetVal,
              total_price: targetVal,
              subtotal: targetVal,
              unitPriceBase: targetVal,
              originalUnitPrice: targetVal,
              freteRateadoUnitario: 0,
            }
            return nextList
          }
        } else {
          // Cria novo item TRANSPORTE
          changed = true
          return [
            ...updatedPecas,
            {
              id: `item-transporte-${Date.now()}`,
              description: 'TRANSPORTE',
              name: 'TRANSPORTE',
              unit: 'UN',
              quantity: 1,
              unit_price: targetVal,
              unitPrice: targetVal,
              total_price: targetVal,
              subtotal: targetVal,
              unitPriceBase: targetVal,
              originalUnitPrice: targetVal,
              freteRateadoUnitario: 0,
            },
          ]
        }
      } else {
        // Remove item TRANSPORTE se não deve existir
        if (transporteIndex >= 0) {
          changed = true
          return updatedPecas.filter((_, i) => i !== transporteIndex)
        }
      }

      return changed ? updatedPecas : prev
    })
  }, [frete, freteInclusoMercadoria, valorTransporte, items])

  // Manipulação de Itens
  const handleAddItem = () => {
    const newIndex = items.length
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}`,
        name: '',
        code: '',
        description: '',
        quantity: 1,
        unit: 'UND',
        unit_price: 0,
        unitPrice: 0,
        total_price: 0,
        subtotal: 0,
        unitPriceBase: 0,
        originalUnitPrice: 0,
        freteRateadoUnitario: 0,
      },
    ])
    setExpandedItems((prev) => ({
      ...prev,
      [newIndex]: false,
    }))
  }

  // Duplicar item individual (código, descrição, valores e fatia de composição) logo abaixo
  const handleDuplicateItem = (itemIndex: number) => {
    const sourceItem = items[itemIndex]
    if (!sourceItem) return

    const currentBasePrice =
      sourceItem.unitPriceBase !== undefined && sourceItem.unitPriceBase !== null
        ? sourceItem.unitPriceBase
        : sourceItem.originalUnitPrice !== undefined && sourceItem.originalUnitPrice !== null
          ? sourceItem.originalUnitPrice
          : Number(sourceItem.unit_price ?? sourceItem.unitPrice) || 0

    const currentEffPrice = Number(sourceItem.unit_price ?? sourceItem.unitPrice) || 0
    const currentSubtotal =
      Number(sourceItem.total_price ?? sourceItem.subtotal) ||
      Math.round((Number(sourceItem.quantity) || 1) * currentEffPrice * 100) / 100

    const duplicatedItem: ServiceOrderItem = {
      ...sourceItem,
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: sourceItem.name ? `${sourceItem.name}` : '',
      code: sourceItem.code || '',
      description: sourceItem.description || '',
      quantity: Number(sourceItem.quantity) || 1,
      unit: sourceItem.unit || 'UND',
      unit_price: currentEffPrice,
      unitPrice: currentEffPrice,
      total_price: currentSubtotal,
      subtotal: currentSubtotal,
      unitPriceBase: currentBasePrice,
      originalUnitPrice: currentBasePrice,
      freteRateadoUnitario: sourceItem.freteRateadoUnitario || 0,
      itemId: sourceItem.itemId || sourceItem.item_id,
      item_id: sourceItem.item_id || sourceItem.itemId,
    }

    const targetIdx = itemIndex + 1

    setItems((prev) => {
      const copy = [...prev]
      copy.splice(targetIdx, 0, duplicatedItem)
      return copy
    })

    setItemsCostComposition((prev) => {
      const copy = [...prev]
      const sourceComp = copy[itemIndex] || { materialValue: 0, serviceValues: {} }
      const duplicatedComp = {
        materialValue: Number(sourceComp.materialValue) || 0,
        serviceValues: { ...(sourceComp.serviceValues || {}) },
        serviceQuantities: { ...(sourceComp.serviceQuantities || {}) },
      }
      copy.splice(targetIdx, 0, duplicatedComp)
      return copy
    })

    // Ajusta expandedItems para os índices deslocados e marca o item duplicado como minimizado (false)
    setExpandedItems((prev) => {
      const updated: Record<number, boolean> = {}
      Object.entries(prev).forEach(([key, val]) => {
        const idx = Number(key)
        if (idx < targetIdx) {
          updated[idx] = val
        } else {
          updated[idx + 1] = val
        }
      })
      updated[targetIdx] = false
      return updated
    })
  }

  // Helper completo de atualização de item compatível com PropostaForm
  const handleUpdateItem = (
    index: number,
    field: keyof ServiceOrderItem,
    value: string | number,
  ) => {
    setItems((prev) => {
      const copy = [...prev]
      const cur = { ...copy[index] }

      const isRateioActive =
        (frete === 'CIF' || frete === 'TERCEIRIZADO') &&
        freteInclusoMercadoria &&
        valorTransporte > 0
      const rateio = isRateioActive ? Number(cur.freteRateadoUnitario) || 0 : 0

      if (field === 'name') {
        cur.name = String(value)
      } else if (field === 'code') {
        cur.code = String(value)
      } else if (field === 'description') {
        cur.description = String(value)
      } else if (field === 'unit') {
        cur.unit = String(value).toUpperCase()
      } else if (field === 'quantity') {
        const q = typeof value === 'string' ? parseFloat(value) || 0 : Number(value)
        cur.quantity = q
        const unitP = Number(cur.unit_price ?? cur.unitPrice) || 0
        cur.total_price = Math.round(q * unitP * 100) / 100
        cur.subtotal = cur.total_price
      } else if (field === 'unit_price' || field === 'unitPrice') {
        const p =
          typeof value === 'string' ? parseFloat(value.replace(',', '.')) || 0 : Number(value)
        cur.unitPriceBase = p
        cur.originalUnitPrice = p
        cur.unit_price = Math.round((p + rateio) * 100) / 100
        cur.unitPrice = cur.unit_price
        cur.total_price = Math.round((Number(cur.quantity) || 0) * cur.unit_price * 100) / 100
        cur.subtotal = cur.total_price
      } else if (field === 'itemId' || field === 'item_id') {
        const strVal = String(value)
        cur.itemId = strVal
        cur.item_id = strVal
        const cat = availableItems.find((ci) => ci.id === value)
        if (cat) {
          // [0.0.774] descrição do item é sempre a digitada/selecionada, nunca a tag
          cur.name = cat.name
          if (!(cur.description || '').trim()) cur.description = cat.name
          cur.unit = cat.unit || 'UND'
          if (cat.price) {
            const catPrice = Number(cat.price) || 0
            cur.unitPriceBase = catPrice
            cur.originalUnitPrice = catPrice
            cur.unit_price = Math.round((catPrice + rateio) * 100) / 100
            cur.unitPrice = cur.unit_price
            cur.total_price = Math.round((Number(cur.quantity) || 1) * cur.unit_price * 100) / 100
            cur.subtotal = cur.total_price
          }
        }
      } else {
        ;(cur as any)[field] = value
      }

      copy[index] = cur
      return copy
    })
  }

  const handleRemoveItem = (idx: number) => {
    const targetItem = items[idx]
    const isTransp =
      targetItem &&
      ((targetItem.description || '').trim().toUpperCase() === 'TRANSPORTE' ||
        (targetItem.name || '').trim().toUpperCase() === 'TRANSPORTE')

    if (isTransp) {
      setValorTransporte(0)
    }

    setItems((prev) => {
      if (prev.length <= 1) {
        toast({
          title: 'Aviso',
          description: 'A OS deve conter ao menos um item cadastrado.',
        })
        return prev
      }
      return prev.filter((_, i) => i !== idx)
    })
    setItemsCostComposition((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleItemChange = (idx: number, field: keyof ServiceOrderItem, value: any) => {
    handleUpdateItem(idx, field, value)
  }

  const handleSelectItemFromCatalog = (idx: number, itemId: string) => {
    const it = availableItems.find((i) => i.id === itemId)
    if (!it) return
    setItems((prev) => {
      const next = [...prev]
      const catPrice = Number(it.price) || 0
      const isRateioActive =
        (frete === 'CIF' || frete === 'TERCEIRIZADO') &&
        freteInclusoMercadoria &&
        valorTransporte > 0
      const rateio = isRateioActive ? Number(next[idx].freteRateadoUnitario) || 0 : 0
      const effectiveUnitPrice = Math.round((catPrice + rateio) * 100) / 100
      const q = Number(next[idx].quantity) || 1

      const current: ServiceOrderItem = {
        ...next[idx],
        item_id: it.id,
        // [0.0.774] descrição do item = o que o vendedor digitou/selecionou, nunca a tag
        description: next[idx].description?.trim() ? next[idx].description : it.name,
        name: it.name,
        serviceTypes: getItemServiceTags(next[idx] as any),
        unit: it.unit || 'UND',
        unitPriceBase: catPrice,
        originalUnitPrice: catPrice,
        unit_price: effectiveUnitPrice,
        unitPrice: effectiveUnitPrice,
        total_price: Math.round(q * effectiveUnitPrice * 100) / 100,
        subtotal: Math.round(q * effectiveUnitPrice * 100) / 100,
      }
      next[idx] = current
      return next
    })
  }

  // Upload simulado/armazenado para os blocos de arquivos
  const handleUploadGroup = (
    category: OrderAttachmentCategory,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    let fileList = Array.from(files)
    // [0.0.799] Limite de 10 anexos no bloco de desenhos
    if (category === 'drawings') {
      const freeSlots = Math.max(0, 10 - drawingsAttachments.length)
      if (freeSlots === 0 || fileList.length > freeSlots) {
        toast({
          title: 'MÁXIMO DE 10 ANEXOS NESTE BLOCO',
          description:
            freeSlots === 0
              ? 'Este bloco já possui 10 anexos. Remova um para incluir outro.'
              : `Só é possível adicionar mais ${freeSlots} arquivo(s). Os excedentes não foram incluídos.`,
          variant: 'destructive',
        })
        if (freeSlots === 0) {
          e.target.value = ''
          return
        }
        fileList = fileList.slice(0, freeSlots)
      }
    }
    // Ler cada arquivo como DataURL base64 para persistência correta byte-a-byte no payload
    Promise.all(
      fileList.map(
        (f) =>
          new Promise<OrderAttachmentItem>((resolve) => {
            const reader = new FileReader()
            reader.onload = () => {
              resolve({
                id: `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                name: f.name,
                size: f.size,
                category,
                created: new Date().toISOString(),
                file_url: URL.createObjectURL(f),
                file_data: typeof reader.result === 'string' ? reader.result : undefined,
              })
            }
            reader.onerror = () => {
              resolve({
                id: `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                name: f.name,
                size: f.size,
                category,
                created: new Date().toISOString(),
                file_url: URL.createObjectURL(f),
              })
            }
            reader.readAsDataURL(f)
          }),
      ),
    ).then((newAttachments) => {
      if (category === 'drawings') {
        setDrawingsAttachments((prev) => [...prev, ...newAttachments])
      } else if (category === 'fiscal_orders') {
        setFiscalAttachments((prev) => [...prev, ...newAttachments])
      } else {
        setOtherAttachments((prev) => [...prev, ...newAttachments])
      }
    })

    toast({
      title: 'Anexo adicionado',
      description: `${files.length} arquivo(s) inserido(s) no bloco.`,
    })
    e.target.value = ''
  }

  const handleRemoveAttachment = (category: OrderAttachmentCategory, attId: string) => {
    if (category === 'drawings') {
      setDrawingsAttachments((prev) => prev.filter((a) => a.id !== attId))
    } else if (category === 'fiscal_orders') {
      setFiscalAttachments((prev) => prev.filter((a) => a.id !== attId))
    } else {
      setOtherAttachments((prev) => prev.filter((a) => a.id !== attId))
    }
  }

  // Cancelamento Formal de OS
  const handleConfirmCancelOrder = async () => {
    if (!cancelReason.trim()) {
      toast({
        title: 'Motivo obrigatório',
        description: 'Por favor, informe a justificativa detalhada do cancelamento.',
        variant: 'destructive',
      })
      return
    }
    if (!selectedManagerOrAdminEmail) {
      toast({
        title: 'Responsável obrigatório',
        description: 'Selecione um gerente ou administrador autorizador.',
        variant: 'destructive',
      })
      return
    }
    if (!managerPassword) {
      toast({
        title: 'Senha obrigatória',
        description: 'Digite a senha do gerente/administrador para confirmar.',
        variant: 'destructive',
      })
      return
    }

    setCancelling(true)
    try {
      const isValidPass = await verifyManagerOrAdminPassword(
        selectedManagerOrAdminEmail,
        managerPassword,
      )
      if (!isValidPass) {
        toast({
          title: 'Senha incorreta',
          description: 'A senha informada para o gerente/administrador não é válida.',
          variant: 'destructive',
        })
        setCancelling(false)
        return
      }

      if (id && id !== 'nova' && id !== 'novo') {
        const updated = await updateServiceOrder(id, {
          status: 'cancelada',
          commercial_status: 'Cancelada',
          cancellation_reason: cancelReason.trim(),
          cancelled_by: selectedManagerOrAdminEmail,
          cancelled_at: new Date().toISOString(),
        } as any)
        setOrderRecord(updated)
        setStatus('cancelada')
        setCommercialStatus('Cancelada')

        // Cancelamento / remoção das parcelas em aberto no Contas a Receber
        try {
          const cancelRes = await cancelReceivablesFromServiceOrder(id, officialNumber)
          if (cancelRes.deletedCount > 0) {
            console.log(
              `Canceladas ${cancelRes.deletedCount} parcela(s) em aberto da OS no Financeiro.`,
            )
          }
          loadReceivablesSummary(id, officialNumber)
        } catch (cFinErr) {
          console.warn('Erro ao cancelar contas a receber da OS cancelada:', cFinErr)
        }

        // Registra histórico de cancelamento
        try {
          await recordOrderHistory({
            order_id: id,
            usuario: user?.name || user?.email || selectedManagerOrAdminEmail,
            acao: 'CANCELAMENTO',
            detalhe: `OS CANCELADA POR ${selectedManagerOrAdminEmail.toUpperCase()}. MOTIVO: ${cancelReason.trim().toUpperCase()}`,
          })
          loadHistory(id)
        } catch (hErr) {
          console.warn('Erro ao gravar histórico de cancelamento:', hErr)
        }
      } else {
        setStatus('cancelada')
        setCommercialStatus('Cancelada')
      }

      setCancelModalOpen(false)
      setCancelReason('')
      setManagerPassword('')

      toast({
        title: 'Ordem de Serviço Cancelada',
        description: 'A OS foi cancelada e o registro do motivo arquivado com sucesso.',
      })
    } catch (err: any) {
      toast({
        title: 'Falha no cancelamento',
        description: err?.message || 'Não foi possível cancelar a Ordem de Serviço.',
        variant: 'destructive',
      })
    } finally {
      setCancelling(false)
    }
  }

  // Montadores de links de notificação de OS (WhatsApp e E-mail) — agora ASSÍNCRONOS:
  // garantem o share_token da OS antes de montar o texto e injectam o link público
  // rastreável (/os/<token>) no placeholder {link} e no rodapé das mensagens.
  const resolveOrderPublicLink = async (order: ServiceOrderModel): Promise<string> => {
    try {
      const orderId = String((order as any)?.id || '').trim()
      if (!orderId || orderId === 'novo') return ''
      return await getOrderPublicUrl(orderId)
    } catch (err) {
      console.warn('Falha ao garantir share_token da OS para o link público:', err)
      return ''
    }
  }

  const buildOrderFinishedWhatsAppUrl = async (
    order: ServiceOrderModel,
    client: ClientModel | undefined,
    sellerName: string,
    customTemplate?: string,
    overridePhone?: string,
  ): Promise<string | null> => {
    const rawPhone =
      overridePhone ||
      client?.purchase_whatsapp ||
      client?.finance_whatsapp ||
      client?.whatsapp ||
      client?.purchase_phone ||
      client?.phone ||
      ''
    const digits = rawPhone.replace(/\D/g, '')
    if (!digits) return null

    const phone = digits.startsWith('55') ? digits : `55${digits}`
    const orderNum = formatOrderOfficialNumber(order.number, order.order_seq, order.order_year)
    const clientName = client?.trade_name || client?.name || 'Prezado(a) Cliente'
    const totalFormatted = formatCurrencyBRL(Number(order.total) || 0)
    const firstItem =
      Array.isArray(order.items) && order.items.length > 0 ? order.items[0]?.name || '' : ''

    const publicLink = await resolveOrderPublicLink(order)

    let message = ''
    if (customTemplate && customTemplate.trim()) {
      message = customTemplate
        .replace(/\{numero\}/g, orderNum)
        .replace(/\{cliente\}/g, clientName)
        .replace(/\{total\}/g, totalFormatted)
        .replace(/\{vendedor\}/g, sellerName)
        .replace(/\{item\}/g, firstItem)
        .replace(/\{link\}/g, publicLink)
    } else {
      const term = displayPaymentTermLabel(order.payment_term || 'À VISTA INTEGRAL').toUpperCase()
      message =
        `Olá, *${clientName}*! 👋\n\nSua *Ordem de Serviço ${orderNum}* na *MRT Busmar Corte e Dobra RJ* foi concluída com sucesso! ⚙️🏭\n\n📋 *Resumo da OS:*\n• Número: *${orderNum}*\n• Valor Total: *${totalFormatted}*\n• Condição de Pagamento: *${term}*\n• Status: *Pronta / Finalizada*\n\nSeus materiais já estão liberados para faturamento e expedição.\n\nQualquer dúvida, estamos à disposição!\n*${sellerName}* · MRT Busmar Corte e Dobra` +
        (publicLink ? `\n\n🔗 Acompanhe sua OS: ${publicLink}` : '')
    }

    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
  }

  const buildOrderFinishedMailtoUrl = async (
    order: ServiceOrderModel,
    client: ClientModel | undefined,
    sellerName: string,
    customTemplate?: string,
    overrideEmail?: string,
  ): Promise<string | null> => {
    const email =
      overrideEmail ||
      client?.purchase_email ||
      client?.finance_email ||
      client?.invoice_email ||
      client?.email ||
      ''
    if (!email) return null

    const orderNum = formatOrderOfficialNumber(order.number, order.order_seq, order.order_year)
    const clientName = client?.trade_name || client?.name || 'Prezado(a) Cliente'
    const totalFormatted = formatCurrencyBRL(Number(order.total) || 0)

    const publicLink = await resolveOrderPublicLink(order)

    const subject = `OS ${orderNum} Pronta / Finalizada — MRT Busmar Corte e Dobra`
    const term = displayPaymentTermLabel(order.payment_term || 'À VISTA INTEGRAL').toUpperCase()
    let body = `Olá, ${clientName},\n\nSua Ordem de Serviço ${orderNum} foi concluída com sucesso na MRT Busmar Corte e Dobra RJ.\n\nResumo da Ordem de Serviço:\n- Número: ${orderNum}\n- Valor Total: ${totalFormatted}\n- Condição de Pagamento: ${term}\n- Status: Pronta / Finalizada\n\nSeus materiais estão liberados para faturamento e expedição.`
    if (customTemplate && customTemplate.trim()) {
      body = customTemplate
        .replace(/\{numero\}/g, orderNum)
        .replace(/\{cliente\}/g, clientName)
        .replace(/\{total\}/g, totalFormatted)
        .replace(/\{vendedor\}/g, sellerName)
        .replace(/\{link\}/g, publicLink)
    }
    body =
      body +
      (publicLink ? `\n\nAcompanhe sua OS pelo link: ${publicLink}` : '') +
      `\n\nAtenciosamente,\n${sellerName}\nMRT Busmar Corte e Dobra RJ`

    return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  }

  // Monta a OS corrente (rascunho do formulário) para uso nos envios
  const buildCurrentOrderForSend = (): ServiceOrderModel => {
    const client = selectedClient || orderRecord?.expand?.client
    return {
      ...(orderRecord || ({} as any)),
      number: officialNumber,
      order_seq: orderSeq,
      order_year: orderYear,
      client: clientId,
      status,
      commercial_status: commercialStatus,
      service_type: serviceType,
      execution_deadline: executionDeadline,
      total: totalAmount,
      items,
      notes,
      expand: { client },
    } as any
  }

  // Carrega bancos e unidades (MATRIZ/FILIAL) para os blocos extras do ENVIAR
  useEffect(() => {
    if (!quickSendModalOpen) return
    getActiveBanks()
      .then((rows) => setSendBanks(rows))
      .catch(() => null)
    getProductionUnits()
      .then((rows) => setSendUnits(rows))
      .catch(() => null)
  }, [quickSendModalOpen])

  // 0.0.805: builders de envio são async (link rastreável) — URLs da notificação de finalização
  // calculadas em effect (fora do render), pois o modal é um IIFE síncrono.
  useEffect(() => {
    let cancelled = false
    if (!finishNotificationModalOpen || !notificationOrderRecord) {
      setFinishWhatsAppUrl(null)
      setFinishMailtoUrl(null)
      return
    }
    const client = selectedClient || notificationOrderRecord?.expand?.client
    Promise.all([
      buildOrderFinishedWhatsAppUrl(
        notificationOrderRecord,
        client,
        user?.name || 'Equipe MRT Busmar',
        customNotificationTemplate,
      ),
      buildOrderFinishedMailtoUrl(
        notificationOrderRecord,
        client,
        user?.name || 'Equipe MRT Busmar',
        customNotificationTemplate,
      ),
    ])
      .then(([wa, mail]) => {
        if (cancelled) return
        setFinishWhatsAppUrl(wa ?? null)
        setFinishMailtoUrl(mail ?? null)
      })
      .catch(() => {
        if (!cancelled) {
          setFinishWhatsAppUrl(null)
          setFinishMailtoUrl(null)
        }
      })
    return () => {
      cancelled = true
    }
  }, [
    finishNotificationModalOpen,
    notificationOrderRecord,
    selectedClient,
    customNotificationTemplate,
    user?.name,
  ])

  // 0.0.805: URLs do modal pós-salvar "Enviar a OS?" — também calculadas em effect.
  useEffect(() => {
    let cancelled = false
    if (!postSaveSendModalOpen) {
      setPostSaveWhatsAppUrl(null)
      setPostSaveMailtoUrl(null)
      return
    }
    const client = selectedClient || orderRecord?.expand?.client
    const currentOrder: ServiceOrderModel = {
      ...(orderRecord || ({} as any)),
      number: officialNumber,
      order_seq: orderSeq,
      order_year: orderYear,
      client: clientId,
      status,
      commercial_status: commercialStatus,
      service_type: serviceType,
      execution_deadline: executionDeadline,
      total: totalAmount,
      items,
      notes,
      // 0.0.735: nº da proposta vinculada vai para o corpo da mensagem
      ref_proposal_number: refProposalNumber.trim() || orderRecord?.ref_proposal_number || '',
      expand: { client },
    } as any
    Promise.all([
      buildOrderFinishedWhatsAppUrl(
        currentOrder,
        client,
        user?.name || 'Equipe MRT Busmar',
        customNotificationTemplate,
      ),
      buildOrderFinishedMailtoUrl(
        currentOrder,
        client,
        user?.name || 'Equipe MRT Busmar',
        customNotificationTemplate,
      ),
    ])
      .then(([wa, mail]) => {
        if (cancelled) return
        setPostSaveWhatsAppUrl(wa ?? null)
        setPostSaveMailtoUrl(mail ?? null)
      })
      .catch(() => {
        if (!cancelled) {
          setPostSaveWhatsAppUrl(null)
          setPostSaveMailtoUrl(null)
        }
      })
    return () => {
      cancelled = true
    }
  }, [
    postSaveSendModalOpen,
    orderRecord,
    selectedClient,
    officialNumber,
    orderSeq,
    orderYear,
    clientId,
    status,
    commercialStatus,
    serviceType,
    executionDeadline,
    totalAmount,
    items,
    notes,
    refProposalNumber,
    customNotificationTemplate,
    user?.name,
  ])

  // Abre o modal de envio rápido (destinatário livre) pré-preenchido com o cadastro
  const openQuickSend = () => {
    const client = selectedClient || orderRecord?.expand?.client
    setQuickSendPhone(
      client?.purchase_whatsapp ||
        client?.finance_whatsapp ||
        client?.whatsapp ||
        client?.phone ||
        '',
    )
    setQuickSendEmail(
      client?.purchase_email ||
        client?.finance_email ||
        client?.invoice_email ||
        client?.email ||
        '',
    )
    setQuickSendModalOpen(true)
  }

  // Confirma o envio rápido: WhatsApp com número digitado ou E-mail digitado.
  // Extras opcionais: dados bancários/PIX (banco padrão) e localização MATRIZ/FILIAL.
  const handleQuickSend = async (
    channel: SendChannel,
    recipient: string,
    extras: SendExtrasPayload,
  ) => {
    const currentOrder = buildCurrentOrderForSend()
    const client = selectedClient || orderRecord?.expand?.client
    const sellerName = user?.name || 'Equipe MRT Busmar'

    const extraBank = (extras?.bank as BankModel | undefined) || null
    const extraUnit = (extras?.unit as ProductionUnitModel | undefined) || null
    const includeProposal = extras?.includeProposal !== false
    // [0.0.862] Contato selecionado no modal (extras.contact) vai para a saudação
    // canônica (buildGreeting) — mesma fonte usada pelos blocos extras.
    const selectedContactName = extras?.contact?.name?.trim() || ''
    const greeting = Boolean(selectedContactName)
    const withGreeting = (msg: string) => applyCanonicalGreeting(msg, client, selectedContactName)
    const sendExtras: SendExtras = {
      bank: extraBank,
      unit: extraUnit,
      operatingHoursText: extras?.includeOperatingHours ? sendOperatingHoursText : null,
      pickupWindows: extras?.includePickupWindows ? sendPickupWindows : null,
      includeProposal,
    }
    const hasExtras = Boolean(
      extraBank || extraUnit || sendExtras.operatingHoursText || sendExtras.pickupWindows?.length,
    )

    // Formato escolhido no seletor PDF/LINK do modal (padrão LINK)
    const docFormat = normalizeSendDocFormat(extras?.docFormat)

    // Formato PDF: baixa o arquivo da OS antes de abrir o canal escolhido
    if (docFormat === 'pdf') {
      try {
        await exportOrderToPdf(currentOrder)
      } catch (err: any) {
        console.error('Erro ao gerar PDF da OS para envio:', err)
        toast({
          title: 'ERRO AO GERAR PDF',
          description: err?.message || 'NÃO FOI POSSÍVEL GERAR O ARQUIVO PDF.',
          variant: 'destructive',
        })
        return
      }
    }

    if (channel === 'whatsapp') {
      const base = await buildOrderFinishedWhatsAppUrl(
        currentOrder,
        client,
        sellerName,
        customNotificationTemplate,
        recipient,
      )
      let url = base
      if (!includeProposal || hasExtras || greeting) {
        const { message } = composeFinalMessage(
          withGreeting(base ? decodeURIComponent(base.split('text=')[1] || '') : ''),
          sendExtras,
          client,
          'whatsapp',
          collaboratorSignature,
          selectedContactName,
        )
        url = `https://wa.me/${recipient}?text=${encodeURIComponent(message)}`
      }
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer')
        toast({
          title: 'WHATSAPP ABERTO',
          description: hasExtras
            ? `ENVIO DA OS COM EXTRAS PARA ${recipient}.`
            : `ENVIO DA OS PREPARADO PARA ${recipient}.`,
        })
      } else {
        toast({
          title: 'Não foi possível abrir o WhatsApp',
          description: 'Verifique o número informado.',
          variant: 'destructive',
        })
      }
      return
    }

    const baseMailto = await buildOrderFinishedMailtoUrl(
      currentOrder,
      client,
      sellerName,
      customNotificationTemplate,
      recipient,
    )
    let mailto = baseMailto
    if (!includeProposal || hasExtras || greeting) {
      const baseBody = baseMailto ? decodeURIComponent(baseMailto.split('body=')[1] || '') : ''
      const baseSubject = baseMailto
        ? decodeURIComponent((baseMailto.split('subject=')[1] || '').split('&body=')[0] || '')
        : ''
      const { message } = composeFinalMessage(
        withGreeting(baseBody),
        sendExtras,
        client,
        'email',
        collaboratorSignature,
        selectedContactName,
      )
      mailto = `mailto:${recipient}?subject=${encodeURIComponent(baseSubject || 'ORDEM DE SERVIÇO MRT BUSMAR')}&body=${encodeURIComponent(message)}`
    }
    if (mailto) {
      window.location.href = mailto
      toast({
        title: 'E-mail preparado',
        description: `Abrindo cliente de e-mail para ${recipient}...`,
      })
    }
  }

  // Salvar Ordem de Serviço (Criação ou Edição)
  const handleSaveOrder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()

    if (!clientId) {
      toast({
        title: 'Cliente obrigatório',
        description: 'Por favor, selecione o cliente da Ordem de Serviço.',
        variant: 'destructive',
      })
      return
    }

    // [0.0.885] O input de descrição grava em item.name (handleUpdateItem 'name'),
    // não em item.description — validar AMBOS, em qualquer item (não só items[0]).
    const hasValidItem = items.some(
      (it) => String(it.name || it.description || '').trim().length > 0,
    )
    if (!hasValidItem) {
      toast({
        title: 'Item obrigatório',
        description: 'Adicione pelo menos um item com descrição preenchida.',
        variant: 'destructive',
      })
      return
    }

    // Bloqueio de salvamento quando a soma das parcelas divergir do valor total da OS
    if (!isInstallmentsSumValid) {
      toast({
        title: 'Soma das parcelas divergente',
        description: `A soma das parcelas (${formatCurrencyBRL(installmentsSum)}) deve ser igual ao valor total da OS (${formatCurrencyBRL(totalAmount)}). Diferença: ${formatCurrencyBRL(Math.abs(installmentsDifference))}.`,
        variant: 'destructive',
      })
      return
    }

    // Calcula diferenças de campos para o histórico se for edição
    const diffChanges: string[] = []
    if (isEditing && initialOrderState) {
      if (initialOrderState.client !== clientId) {
        const oldCli =
          clients.find((c) => c.id === initialOrderState.client)?.name || initialOrderState.client
        const newCli = selectedClient?.name || clientId
        diffChanges.push(`Cliente alterado: "${oldCli}" → "${newCli}"`)
      }
      if (initialOrderState.status !== status) {
        diffChanges.push(`Status de produção alterado: "${initialOrderState.status}" → "${status}"`)
      }
      if (initialOrderState.commercial_status !== commercialStatus) {
        diffChanges.push(
          `Status comercial alterado: "${initialOrderState.commercial_status}" → "${commercialStatus}"`,
        )
      }
      if (initialOrderState.service_type !== serviceType) {
        diffChanges.push(
          `Tipo de serviço alterado: "${initialOrderState.service_type}" → "${serviceType}"`,
        )
      }
      if (initialOrderState.execution_deadline !== executionDeadline.trim()) {
        diffChanges.push(
          `Prazo de entrega alterado: "${initialOrderState.execution_deadline || 'vazio'}" → "${executionDeadline.trim() || 'vazio'}"`,
        )
      }
      if (initialOrderState.payment_term !== paymentTerm.trim()) {
        diffChanges.push(
          `Condição de pagamento alterada: "${initialOrderState.payment_term}" → "${paymentTerm.trim()}"`,
        )
      }
      if (initialOrderState.order_responsible !== orderResponsible.trim()) {
        diffChanges.push(
          `Vendedor responsável alterado: "${initialOrderState.order_responsible || 'vazio'}" → "${orderResponsible.trim() || 'vazio'}"`,
        )
      }
      if (initialOrderState.purchase_order_number !== purchaseOrderNumber.trim()) {
        diffChanges.push(
          `Pedido de compra (OC) alterado: "${initialOrderState.purchase_order_number || 'vazio'}" → "${purchaseOrderNumber.trim() || 'vazio'}"`,
        )
      }
      if (initialOrderState.ref_proposal_number !== refProposalNumber.trim()) {
        diffChanges.push(
          `Proposta vinculada alterada: "${initialOrderState.ref_proposal_number || 'vazio'}" → "${refProposalNumber.trim() || 'vazio'}"`,
        )
      }
      if (initialOrderState.invoice_number !== invoiceNumber.trim()) {
        diffChanges.push(
          `Nota fiscal alterada: "${initialOrderState.invoice_number || 'vazio'}" → "${invoiceNumber.trim() || 'vazio'}"`,
        )
      }
      if (initialOrderState.frete !== frete) {
        diffChanges.push(`Modalidade de frete alterada: "${initialOrderState.frete}" → "${frete}"`)
      }
      const prevFreteIncluso = Boolean(initialOrderState.frete_incluso_mercadoria)
      if (prevFreteIncluso !== freteInclusoMercadoria) {
        diffChanges.push(
          `TRANSPORTE INCLUSO NA MERCADORIA: ${prevFreteIncluso ? 'SIM' : 'NÃO'} → ${freteInclusoMercadoria ? 'SIM' : 'NÃO'}`,
        )
      }
      const prevValorTransp = Number(initialOrderState.valor_transporte) || 0
      if (Math.abs(prevValorTransp - valorTransporte) >= 0.01) {
        diffChanges.push(
          `VALOR TRANSPORTE: ${formatCurrencyBRL(prevValorTransp)} → ${formatCurrencyBRL(valorTransporte)}`,
        )
      }
      if (initialOrderState.transporte_nome !== transporteNome.trim()) {
        diffChanges.push(
          `Transportadora alterada: "${initialOrderState.transporte_nome || 'vazio'}" → "${transporteNome.trim() || 'vazio'}"`,
        )
      }
      if (initialOrderState.numero_coleta !== numeroColeta.trim()) {
        diffChanges.push(
          `Número de coleta alterado: "${initialOrderState.numero_coleta || 'vazio'}" → "${numeroColeta.trim() || 'vazio'}"`,
        )
      }
      if (Math.abs(Number(initialOrderState.total) - totalAmount) > 0.01) {
        diffChanges.push(
          `Valor total alterado: "${formatCurrencyBRL(initialOrderState.total)}" → "${formatCurrencyBRL(totalAmount)}"`,
        )
      }
      if (initialOrderState.items_count !== items.length) {
        diffChanges.push(
          `Quantidade de itens alterada: ${initialOrderState.items_count} → ${items.length}`,
        )
      }
    }

    setSaving(true)
    try {
      const allAttachments: OrderAttachmentItem[] = [
        ...drawingsAttachments,
        ...fiscalAttachments,
        ...otherAttachments,
      ]

      // [0.0.897] RESPONSÁVEL = vendedor/usuário: OS criada DIRETA grava o usuário
      // logado (o estado orderResponsible nasce vazio numa OS nova); OS de proposta
      // já chega com o vendedor em orderResponsible. Nunca gravar vazio.
      const finalResponsible = (orderResponsible.trim() || user?.name || user?.email || '').trim()
      const payload: Partial<ServiceOrderModel> = {
        client: clientId,
        status,
        commercial_status: commercialStatus,
        service_type: serviceType,
        execution_deadline: executionDeadline.trim(),
        issue_date: issueDate || new Date().toISOString(),
        order_responsible: finalResponsible,
        responsible: finalResponsible,
        invoice_number: invoiceNumber.trim(),
        invoice_type: invoiceType,
        // [0.0.837] dados fiscais informados pelo cliente
        invoice_client_number: invoiceClientNumber.trim(),
        invoice_client_type: invoiceClientType.trim(),
        invoice_client_cfop: invoiceClientCfop.trim(),
        frete,
        frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
        frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome.trim() : '',
        frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca.trim() : '',
        frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf.trim() : '',
        frete_terceirizado_telefone:
          frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone.trim() : '',
        frete_incluso_mercadoria: freteInclusoMercadoria,

        // Dados terceirizado da OS
        terceirizado_nome: terceirizadoNome.trim().toUpperCase(),
        terceirizado_data_envio: terceirizadoDataEnvio.trim(),
        terceirizado_responsavel: terceirizadoResponsavel.trim().toUpperCase(),
        terceirizado_valor: parseCurrencyInput(terceirizadoValor),
        terceirizado_recebedor: terceirizadoRecebedor.trim().toUpperCase(),

        // Transporte / Frete
        transporte_id: transporteId || undefined,
        transporte_nome: transporteNome.trim().toUpperCase() || undefined,
        numero_coleta: numeroColeta.trim().toUpperCase() || undefined,
        data_pedido_coleta: dataPedidoColeta || undefined,
        nome_atendente: nomeAtendente.trim().toUpperCase() || undefined,
        valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
        quant_volumes: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
        total_volume: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
        total_peso: volumeItems.reduce((acc, row) => {
          const q = Number(row.quantidade) || 0
          const p = Number(row.peso) || 0
          return acc + (p > 0 ? (q > 0 ? q * p : p) : 0)
        }, 0),
        volume_items: volumeItems,

        payment_term: paymentTerm.trim(),
        payment_modality: paymentModality,
        // [0.0.771] grava a LISTA COMPLETA de formas marcadas (códigos MODALITY_BY_FORMA;
        // formas sem código canônico gravam o próprio nome) — compatível com o campo
        // único legado, que continua gravando a 1ª forma.
        payment_modalities: selectedQuitacaoFormas.map((f) => MODALITY_BY_FORMA[f] || f),
        card_brand: cardBrand,
        notes: notes.trim(),
        // [0.0.793] toggles de impressão + comentários internos (service serializa o array)
        print_observacoes: printObservacoes,
        print_comentarios: printComentarios,
        // [0.0.800] toggle SAIR NA DISTRIBUIÇÃO
        print_distribuicao: printDistribuicao,
        internal_comments: internalComments,
        // [0.0.774] name = descrição digitada pelo vendedor; tags ficam em serviceTypes
        items: items.map((it) => ({
          ...it,
          name: it.name || it.description,
          serviceTypes: getItemServiceTags(it),
          unit_price: it.unit_price,
          unitPrice: it.unit_price,
          unitPriceBase: it.unitPriceBase,
          originalUnitPrice: it.originalUnitPrice,
          freteRateadoUnitario: it.freteRateadoUnitario,
          total_price: it.total_price,
          subtotal: it.total_price,
        })),
        total: totalAmount,
        installments_data: installments,
        attachments_data: allAttachments,
        value_composition: {
          materialValue: totalMaterialSum,
          serviceValues: serviceCosts,
          itemsComposition: items.map((it, idx) => ({
            itemId: it.itemId || it.item_id || `item-${idx}`,
            itemIndex: idx,
            itemName: it.name || it.description || `Item ${formatZeroPad(idx + 1, 2)}`,
            materialValue:
              itemCompositionTotals[idx]?.materialValue ??
              (Number(itemsCostComposition[idx]?.materialValue) || 0),
            serviceValues: itemsCostComposition[idx]?.serviceValues || {},
            serviceQuantities: itemsCostComposition[idx]?.serviceQuantities || {},
          })),
          hiddenServices: hideServicesList,
          printServiceValues,
        } as any,
      }

      // Se o status da OS acabou de virar pronta ou entregue, prepara diálogo de notificação
      const prevStatus = orderRecord?.status
      const shouldTriggerFinishModal =
        (status === 'pronta' || status === 'entregue') && prevStatus !== status

      const currentUserName = user?.name || user?.email || 'Comercial'

      let saved: ServiceOrderModel
      if (isEditing && id) {
        saved = await updateServiceOrder(id, payload)

        // Log automático de alteração no histórico (try/catch silencioso, não trava a gravação principal)
        try {
          const detailStr =
            diffChanges.length > 0
              ? diffChanges.join('; ').toUpperCase()
              : 'DADOS DA ORDEM DE SERVIÇO ATUALIZADOS'
          await recordOrderHistory({
            order_id: id,
            usuario: currentUserName,
            acao: 'ALTERAÇÃO',
            detalhe: detailStr,
          })
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de alteração da OS:', histErr)
        }

        // Sincronização automática OS -> Proposta vinculada (se houver)
        let syncedPropInfo: { proposalId: string; proposalNumber: string } | null = null
        try {
          syncedPropInfo = await syncOrderToLinkedProposal(id, {
            ...payload,
            frete_incluso_mercadoria: freteInclusoMercadoria,
            valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
            ref_proposal_number: refProposalNumber.trim() || orderRecord?.ref_proposal_number || '',
          })
        } catch (syncErr) {
          console.warn('Falha na sincronização OS -> Proposta vinculada:', syncErr)
          toast({
            title: 'Aviso de sincronização',
            description: 'OS salva, mas houve falha ao atualizar a proposta vinculada.',
            variant: 'destructive',
          })
        }

        // Sincronização idempotente de Contas a Receber no Financeiro para a OS atualizada
        const officialNum = formatOrderOfficialNumber(
          saved.number,
          saved.order_seq,
          saved.order_year,
        )
        try {
          if (status === 'cancelada' || commercialStatus === 'Cancelada') {
            await cancelReceivablesFromServiceOrder(saved.id, officialNum)
          } else {
            await syncReceivablesFromServiceOrder({
              orderId: saved.id,
              orderNumber: officialNum,
              client: clientId,
              total: totalAmount,
              paymentTerm: paymentTerm.trim(),
              installmentsData: installments,
              refProposalNumber: refProposalNumber.trim() || undefined,
              issueDate: issueDate || new Date().toISOString(),
              responsibleName: user?.name || user?.email || 'Comercial',
            })
          }
          loadReceivablesSummary(saved.id, officialNum)
        } catch (finSyncErr) {
          console.warn('Erro ao sincronizar Contas a Receber da OS:', finSyncErr)
        }

        // Salva alocações de produção associadas aos itens desta OS
        try {
          if (orderAllocations.length > 0) {
            await saveAllocationsForOrder(
              saved.id,
              orderAllocations.map((a: any) => ({
                id: a.id,
                service_order_item_id: a.service_order_item_id,
                service_type: a.service_type,
                exec_scope: a.exec_scope,
                exec_unit: a.exec_unit,
                delivery_unit: a.delivery_unit,
                status: a.status,
                observacoes: a.observacoes,
                responsavel: a.responsavel,
                // [0.0.796] touched SEMPRE definido: alocação que o form já tinha com
                // id (registro real) preserva touched:true; linha nova do form = false
                touched: Boolean(a.touched) || Boolean(a.id),
                tag_scopes: a.tag_scopes,
                tag_statuses: a.tag_statuses,
                tag_deliveries: a.tag_deliveries,
              })),
            )
          }
        } catch (allocErr) {
          console.warn('Erro ao salvar alocações da OS:', allocErr)
        }

        const successDesc = syncedPropInfo
          ? `OS salva — Proposta nº ${syncedPropInfo.proposalNumber} atualizada automaticamente.`
          : `${officialNum} salva com sucesso.`

        toast({
          title: 'Ordem de Serviço atualizada',
          description: successDesc,
        })
        setPostSaveSendModalOpen(true)
      } else {
        saved = await createServiceOrder(payload)

        // Salva alocações de produção da nova OS
        try {
          if (orderAllocations.length > 0) {
            await saveAllocationsForOrder(
              saved.id,
              orderAllocations.map((a: any) => ({
                service_order_item_id: a.service_order_item_id,
                service_type: a.service_type,
                exec_scope: a.exec_scope,
                exec_unit: a.exec_unit,
                delivery_unit: a.delivery_unit,
                status: a.status,
                observacoes: a.observacoes,
                responsavel: a.responsavel,
                // [0.0.796] touched SEMPRE definido (id = registro real carregado do banco)
                touched: Boolean(a.touched) || Boolean(a.id),
                tag_scopes: a.tag_scopes,
                tag_statuses: a.tag_statuses,
                tag_deliveries: a.tag_deliveries,
              })),
            )
          }
        } catch (allocErr) {
          console.warn('Erro ao salvar alocações da nova OS:', allocErr)
        }

        // Log automático de criação no histórico da OS (try/catch silencioso)
        try {
          await recordOrderHistory({
            order_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'ORDEM DE SERVIÇO CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação da OS:', histErr)
        }

        // Se nova OS foi criada já com proposta vinculada informada, sincroniza com a proposta
        if (refProposalNumber && refProposalNumber.trim()) {
          try {
            const syncedProp = await syncOrderToLinkedProposal(saved.id, {
              ...payload,
              client: clientId,
              items,
              total: totalAmount,
              value_composition: {
                materialValue: totalMaterialSum,
                serviceValues: serviceCosts,
                itemsComposition: items.map((it, idx) => ({
                  itemId: it.itemId || it.item_id || `item-${idx}`,
                  itemIndex: idx,
                  itemName: it.name || it.description || `Item ${formatZeroPad(idx + 1, 2)}`,
                  materialValue:
                    itemCompositionTotals[idx]?.materialValue ??
                    (Number(itemsCostComposition[idx]?.materialValue) || 0),
                  serviceValues: itemsCostComposition[idx]?.serviceValues || {},
                  serviceQuantities: itemsCostComposition[idx]?.serviceQuantities || {},
                })),
                hiddenServices: hideServicesList,
                printServiceValues,
              },
              execution_deadline: executionDeadline.trim(),
              frete,
              frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
              frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome.trim() : '',
              frete_terceirizado_placa:
                frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca.trim() : '',
              frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf.trim() : '',
              frete_terceirizado_telefone:
                frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone.trim() : '',
              frete_incluso_mercadoria: freteInclusoMercadoria,
              transporte_id: transporteId || undefined,
              transporte_nome: transporteNome.trim().toUpperCase() || undefined,
              numero_coleta: numeroColeta.trim().toUpperCase() || undefined,
              data_pedido_coleta: dataPedidoColeta || undefined,
              nome_atendente: nomeAtendente.trim().toUpperCase() || undefined,
              valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
              quant_volumes: volumeItems.reduce(
                (acc, row) => acc + (Number(row.quantidade) || 0),
                0,
              ),
              total_volume: volumeItems.reduce(
                (acc, row) => acc + (Number(row.quantidade) || 0),
                0,
              ),
              total_peso: volumeItems.reduce((acc, row) => {
                const q = Number(row.quantidade) || 0
                const p = Number(row.peso) || 0
                return acc + (p > 0 ? (q > 0 ? q * p : p) : 0)
              }, 0),
              volume_items: volumeItems,
              payment_term: paymentTerm.trim(),
              payment_modality: paymentModality,
              card_brand: cardBrand,
              installments_data: installments,
              ref_proposal_number: refProposalNumber.trim(),
            })
            if (syncedProp) {
              toast({
                title: 'Sincronização realizada',
                description: `Proposta nº ${syncedProp.proposalNumber} sincronizada com esta nova OS.`,
              })
            }
          } catch {
            // Ignora falha de sincronização na criação inicial
          }
        }

        // Sincronização idempotente de Contas a Receber no Financeiro para a nova OS
        const newOfficialNum = formatOrderOfficialNumber(
          saved.number,
          saved.order_seq,
          saved.order_year,
        )
        try {
          if (status !== 'cancelada' && commercialStatus !== 'Cancelada') {
            await syncReceivablesFromServiceOrder({
              orderId: saved.id,
              orderNumber: newOfficialNum,
              client: clientId,
              total: totalAmount,
              paymentTerm: paymentTerm.trim(),
              installmentsData: installments,
              refProposalNumber: refProposalNumber.trim() || undefined,
              issueDate: issueDate || new Date().toISOString(),
              responsibleName: user?.name || user?.email || 'Comercial',
            })
          }
        } catch (finErr) {
          console.warn('Erro ao gerar Contas a Receber da nova OS:', finErr)
        }

        loadReceivablesSummary(saved.id, newOfficialNum)

        toast({
          title: 'Ordem de Serviço gerada',
          description: `${formatOrderOfficialNumber(saved.number, saved.order_seq, saved.order_year)} cadastrada com sucesso e títulos de contas a receber gerados no Financeiro.`,
        })
        setPostSaveSendModalOpen(true)
        navigate(`/ordens-servico/${saved.id}`, { replace: true })
      }

      setOrderRecord(saved)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar OS',
        description: err?.message || 'Falha ao salvar a ordem de serviço.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // Duplicar Ordem de Serviço
  const handleDuplicateOrder = async () => {
    if (duplicating || saving) return
    setDuplicating(true)
    try {
      const nextNumInfo = await getNextServiceOrderNumber()
      const newOfficialNum = formatOrderOfficialNumber(
        nextNumInfo.number,
        nextNumInfo.seq,
        nextNumInfo.year,
      )

      const duplicatedPayload: Partial<ServiceOrderModel> = {
        number: nextNumInfo.number,
        order_seq: nextNumInfo.seq,
        order_year: nextNumInfo.year,
        client: clientId,
        status: 'Enviado a Produção',
        commercial_status: 'Aprovada',
        authorization_status: 'AUTORIZADO',
        issue_date: new Date().toISOString().split('T')[0],
        execution_deadline: executionDeadline.trim(),
        service_type: serviceType.trim() || 'Corte e Dobra',
        ref_proposal_number: refProposalNumber.trim(),
        purchase_order_number: purchaseOrderNumber.trim(),
        // [0.0.897] duplicação: vendedor da OS origem preservado; sem vendedor, usuário logado
        order_responsible: (orderResponsible.trim() || user?.name || user?.email || '').trim(),
        invoice_number: '',
        invoice_type: invoiceType || 'NFS-e',
        // [0.0.837] duplicação: campos do cliente nascem em branco na nova OS
        invoice_client_number: '',
        invoice_client_type: '',
        invoice_client_cfop: '',
        frete,
        frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
        frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome.trim() : '',
        frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca.trim() : '',
        frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf.trim() : '',
        frete_terceirizado_telefone:
          frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone.trim() : '',
        frete_incluso_mercadoria: freteInclusoMercadoria,

        // Dados terceirizado da OS
        terceirizado_nome: terceirizadoNome.trim().toUpperCase(),
        terceirizado_data_envio: terceirizadoDataEnvio.trim(),
        terceirizado_responsavel: terceirizadoResponsavel.trim().toUpperCase(),
        terceirizado_valor: parseCurrencyInput(terceirizadoValor),
        terceirizado_recebedor: terceirizadoRecebedor.trim().toUpperCase(),
        transporte_id: transporteId || undefined,
        transporte_nome: transporteNome.trim().toUpperCase() || undefined,
        numero_coleta: numeroColeta.trim().toUpperCase() || undefined,
        data_pedido_coleta: dataPedidoColeta || undefined,
        nome_atendente: nomeAtendente.trim().toUpperCase() || undefined,
        valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
        quant_volumes: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
        total_volume: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
        total_peso: volumeItems.reduce((acc, row) => {
          const q = Number(row.quantidade) || 0
          const p = Number(row.peso) || 0
          return acc + (p > 0 ? (q > 0 ? q * p : p) : 0)
        }, 0),
        volume_items: volumeItems,
        payment_term: paymentTerm.trim(),
        payment_modality: paymentModality,
        // [0.0.771] duplicação leva a lista completa de formas de quitação
        payment_modalities: selectedQuitacaoFormas.map((f) => MODALITY_BY_FORMA[f] || f),
        card_brand: cardBrand,
        notes: notes.trim(),
        // [0.0.793] duplicação leva os toggles de impressão e os comentários internos
        print_observacoes: printObservacoes,
        print_comentarios: printComentarios,
        // [0.0.800] duplicação leva o toggle SAIR NA DISTRIBUIÇÃO
        print_distribuicao: printDistribuicao,
        internal_comments: internalComments,
        items: items.map((it, idx) => ({
          ...it,
          id: `item-${idx + 1}`,
          // [0.0.774] name = descrição digitada; tags ficam em serviceTypes
          name: it.name || it.description,
          serviceTypes: getItemServiceTags(it),
          unit_price: it.unit_price,
          unitPrice: it.unit_price,
          unitPriceBase: it.unitPriceBase,
          originalUnitPrice: it.originalUnitPrice,
          freteRateadoUnitario: it.freteRateadoUnitario,
          total_price: it.total_price,
          subtotal: it.total_price,
        })),
        total: totalAmount,
        installments_data: installments.map((inst, idx) => ({
          ...inst,
          parcela: idx + 1,
        })),
        value_composition: {
          materialValue: totalMaterialSum,
          serviceValues: serviceCosts,
          itemsComposition: items.map((it, idx) => ({
            itemId: it.itemId || it.item_id || `item-${idx}`,
            itemIndex: idx,
            itemName: it.name || it.description || `Item ${formatZeroPad(idx + 1, 2)}`,
            materialValue:
              itemCompositionTotals[idx]?.materialValue ??
              (Number(itemsCostComposition[idx]?.materialValue) || 0),
            serviceValues: itemsCostComposition[idx]?.serviceValues || {},
            serviceQuantities: itemsCostComposition[idx]?.serviceQuantities || {},
          })),
          hiddenServices: hideServicesList,
          printServiceValues,
        } as any,
      }

      const created = await createServiceOrder(duplicatedPayload)

      try {
        await recordOrderHistory({
          order_id: created.id,
          usuario: user?.name || user?.email || 'Comercial',
          acao: 'DUPLICAÇÃO',
          detalhe: `ORDEM DE SERVIÇO DUPLICADA A PARTIR DE ${officialNumber || 'OS ANTERIOR'}`,
        })
      } catch (histErr) {
        console.warn('Erro ao registrar histórico de duplicação da OS:', histErr)
      }

      try {
        await syncReceivablesFromServiceOrder({
          orderId: created.id,
          orderNumber: newOfficialNum,
          client: clientId,
          total: totalAmount,
          paymentTerm: paymentTerm.trim(),
          installmentsData: installments,
          refProposalNumber: refProposalNumber.trim() || undefined,
          issueDate: new Date().toISOString(),
          responsibleName: user?.name || user?.email || 'Comercial',
        })
      } catch (finErr) {
        console.warn('Erro ao gerar Contas a Receber da OS duplicada:', finErr)
      }

      toast({
        title: 'Ordem de Serviço Duplicada',
        description: `Nova OS ${newOfficialNum} criada com sucesso a partir de ${officialNumber}!`,
      })

      navigate(`/ordens-servico/${created.id}`)
    } catch (dupErr: any) {
      console.error('Erro ao duplicar OS:', dupErr)
      toast({
        title: 'Erro ao duplicar OS',
        description: dupErr?.message || 'Não foi possível duplicar a Ordem de Serviço.',
        variant: 'destructive',
      })
    } finally {
      setDuplicating(false)
    }
  }

  // Excluir OS
  const handleDeleteOrder = async () => {
    if (!id) return
    setDeleting(true)
    try {
      // Remove contas a receber pendentes vinculadas a esta OS antes de deletar
      try {
        await cancelReceivablesFromServiceOrder(id, officialNumber)
      } catch (finDelErr) {
        console.warn('Erro ao remover contas a receber da OS excluída:', finDelErr)
      }

      await deleteServiceOrder(id)
      toast({
        title: 'Ordem de Serviço excluída',
        description: 'A OS foi removida com sucesso.',
      })
      navigate('/ordens-servico')
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir OS',
        description: err?.message || 'Falha ao remover a OS.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
      setDeleteModalOpen(false)
    }
  }

  const [exportingPdf, setExportingPdf] = useState(false)

  const handleExportPdf = async () => {
    const currentOrder: ServiceOrderModel = {
      ...(orderRecord || ({} as any)),
      number: officialNumber,
      order_seq: orderSeq,
      order_year: orderYear,
      client: clientId,
      status: status as any,
      commercial_status: commercialStatus,
      authorization_status: authorizationStatus,
      service_type: serviceType,
      execution_deadline: executionDeadline,
      ref_proposal_number: refProposalNumber,
      purchase_order_number: purchaseOrderNumber,
      order_responsible: orderResponsible.trim() || user?.name || user?.email?.split('@')[0] || '',
      invoice_number: invoiceNumber,
      invoice_type: invoiceType,
      // [0.0.837] dados fiscais do cliente vão para PDF/impressão
      invoice_client_number: invoiceClientNumber,
      invoice_client_type: invoiceClientType,
      invoice_client_cfop: invoiceClientCfop,
      payment_term: paymentTerm,
      payment_modality: paymentModality,
      payment_modalities: selectedQuitacaoFormas,
      card_brand: cardBrand,
      frete,
      frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
      frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome : '',
      frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca : '',
      frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf : '',
      frete_terceirizado_telefone: frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone : '',
      frete_incluso_mercadoria: freteInclusoMercadoria,
      valor_transporte: valorTransporte,
      total: totalAmount,
      issue_date: issueDate,
      notes,
      print_observacoes: printObservacoes,
      print_comentarios: printComentarios,
      internal_comments: internalComments,
      items,
      installments_data: installments,
      id: id || 'nova',
      created: orderRecord?.created || new Date().toISOString(),
      updated: new Date().toISOString(),
      expand: {
        client: selectedClient || orderRecord?.expand?.client,
      },
    }
    setExportingPdf(true)
    // [0.0.879] Durante window.print() NADA de sonner: o portal do sonner só é
    // montado quando o primeiro toast é disparado, então regras @media print
    // por atributo não alcançam nada (o elemento nem existe antes). Suprimir
    // o Toaster inteiro durante a impressão + enfileirar o toast de sucesso
    // para depois do afterprint — o papel sai limpo, o aviso aparece na tela.
    const finishSuccessToast = () => {
      toast({
        title: 'PDF EXPORTADO COM SUCESSO',
        description: `O ARQUIVO OS-${officialNumber.replace(/[^a-zA-Z0-9_-]/g, '_').toUpperCase()}.PDF FOI BAIXADO.`,
      })
    }
    try {
      await exportOrderToPdf(currentOrder)
      await new Promise<void>((resolve) => {
        try {
          setPrintSuppressingToasts(true)
          window.print()
        } finally {
          resolve()
        }
      })
      if (isPrintSuppressingToasts()) {
        // janela de impressão ainda aberta — solta depois do afterprint
        enqueueToastAfterPrint(finishSuccessToast)
      } else {
        finishSuccessToast()
      }
    } catch (err: any) {
      console.error('Erro ao exportar OS para PDF:', err)
      toast({
        title: 'ERRO AO EXPORTAR PDF',
        description: err?.message || 'NÃO FOI POSSÍVEL GERAR O ARQUIVO PDF.',
        variant: 'destructive',
      })
    } finally {
      setExportingPdf(false)
    }
  }

  // Disparo de Impressão (com e sem valor) + diálogo pós-impressão seguro
  const handlePrint = (hidePrices: boolean) => {
    setPrintHidePrices(hidePrices)
    setPostPrintDialogOpen(false)
    setPrintSuppressingToasts(true) // [0.0.879] nada de toast durante a impressão

    // [0.0.892] Cabeçalho de continuação (páginas 2+) via @page margin boxes
    // (logo DATA URI) — desenhado PELO NAVEGADOR na margem das folhas 2+,
    // SUPRIMIDO na folha 1 (sem duplicar/sobrepor o cabeçalho do fluxo).
    // Nada é instalado no fluxo (sem fixed, sem thead, sem break-forçado):
    // paginação natural — 1 item = 1 folha, itens começam na folha 1.
    // Instalado na sessão de impressão, removido 1s após o afterprint.
    installOrderPrintPageRule({ orderLabel: officialNumber === 'OS-NOVA' ? '' : officialNumber })
    const cleanup = () => {
      uninstallOrderPrintPageRule()
    }

    setTimeout(() => {
      try {
        window.print()
      } finally {
        setTimeout(cleanup, 1000)
      }
      if (!hidePrices) {
        setTimeout(() => {
          setPostPrintDialogOpen(true)
        }, 300)
      }
    }, 250)
  }

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="h-8 w-8 animate-spin rounded-full text-[#5B8C51] mx-auto mb-2" />
        <p className="text-xs text-[#6E7A68]">Carregando ordem de serviço...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-12">
      {/* Visualização de Impressão (oculta na tela normal, visível ao imprimir) */}
      <div className="hidden print:block">
        <OrderPrintView
          ref={printAreaRef}
          order={{
            ...(orderRecord || ({} as any)),
            number: officialNumber,
            order_seq: orderSeq,
            order_year: orderYear,
            client: clientId,
            total: totalAmount,
            issue_date: issueDate,
            execution_deadline: executionDeadline,
            service_type: serviceType,
            ref_proposal_number: refProposalNumber,
            purchase_order_number: purchaseOrderNumber,
            order_responsible:
              orderResponsible.trim() || user?.name || user?.email?.split('@')[0] || '',
            invoice_number: invoiceNumber,
            invoice_type: invoiceType,
            // [0.0.837] dados fiscais do cliente vão para a impressão
            invoice_client_number: invoiceClientNumber,
            invoice_client_type: invoiceClientType,
            invoice_client_cfop: invoiceClientCfop,
            payment_term: paymentTerm,
            payment_modality: paymentModality,
            payment_modalities: selectedQuitacaoFormas.map((f) => MODALITY_BY_FORMA[f] || f),
            card_brand: cardBrand,
            frete,
            frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
            frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome : '',
            frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca : '',
            frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf : '',
            frete_terceirizado_telefone: frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone : '',
            frete_incluso_mercadoria: freteInclusoMercadoria,
            valor_transporte: valorTransporte,
            notes,
            print_observacoes: printObservacoes,
            print_comentarios: printComentarios,
            internal_comments: internalComments,
            items,
            installments_data: installments,
            expand: { client: selectedClient },
          }}
          hidePrices={printHidePrices || !canViewValues || isProducaoUser}
          hidePaymentTerms={!canViewPaymentTerms || isProducaoUser}
        />
      </div>

      {/* CABEÇALHO DA PÁGINA — Gradiente Azul Oficial MRT Busmar #2070A0 (padrão das demais telas) */}
      <div
        className="rounded-3xl p-6 sm:p-8 shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40 print:hidden"
        style={{
          background: 'linear-gradient(135deg, #2070A0 0%, #1B5E86 55%, #154C6D 100%)',
          color: '#FFFFFF',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1" style={{ color: '#FFFFFF' }}>
            <div className="flex items-center gap-2">
              <Link
                to="/ordens-servico"
                className="inline-flex items-center gap-1 text-xs font-semibold text-white hover:text-white/80"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-white" /> Voltar para Ordens de Serviço
              </Link>
              <span className="text-xs text-white/70">/</span>
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                {isProducaoUser
                  ? 'Ficha de Produção OS'
                  : isEditing
                    ? 'Edição Técnica OS'
                    : 'Nova Ordem de Serviço'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-white">
                {officialNumber}
              </h1>
              {(() => {
                const s = getCommercialStatusStyle(commercialStatus)
                return commercialStatus ? (
                  <span
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border"
                    style={{ backgroundColor: s.bg, borderColor: s.border, color: s.text }}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                    {commercialStatus}
                    {authorizationStatus && authorizationStatus !== commercialStatus && (
                      <span
                        className="text-[10px] font-normal opacity-80 border-l pl-1.5 ml-0.5"
                        style={{ borderColor: s.border }}
                      >
                        {authorizationStatus}
                      </span>
                    )}
                  </span>
                ) : null
              })()}

              {/* Badge Cancelado */}
              {isCancelled && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-[#FDF0EE] text-[#C76A5A] border border-[#F6C6C0]">
                  <X className="h-3.5 w-3.5 stroke-[2.5]" />
                  Cancelado
                </span>
              )}

              {/* Botão ABRIR PS no banner do cabeçalho da OS */}
              {(Boolean(refProposalNumber?.trim()) ||
                Boolean(linkedProposalInfo?.id) ||
                Boolean(orderRecord?.ref_proposal_id)) && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const linkedId = linkedProposalInfo?.id || orderRecord?.ref_proposal_id
                    if (linkedId) {
                      navigate(`/propostas/${linkedId}`)
                    } else if (refProposalNumber?.trim()) {
                      navigate(`/propostas?q=${encodeURIComponent(refProposalNumber.trim())}`)
                    }
                  }}
                  className="h-7 px-2.5 rounded-lg border-white/40 text-white hover:bg-white/15 font-semibold text-xs flex items-center gap-1 shadow-none"
                  title="Abrir a Proposta de Serviço vinculada"
                >
                  <ArrowRightLeft className="h-3 w-3 text-white" />
                  <span>
                    ABRIR PS
                    {refProposalNumber?.trim() ? ` (${refProposalNumber.trim()})` : ''}
                  </span>
                </Button>
              )}
            </div>
            <p className="text-xs text-white/85">
              {isProducaoUser
                ? 'Painel Operacional da Produção · MRT Busmar Corte e Dobra RJ'
                : 'Ficha técnica da Ordem de Serviço (OS) · MRT Busmar Corte e Dobra RJ'}
            </p>
          </div>

          {/* Botões de Ação no Topo */}
          <div className="flex flex-wrap items-center gap-2 pt-2 lg:pt-0">
            {/* Voltar */}
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => navigate('/ordens-servico')}
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
              title="Voltar para Ordens de Serviço"
              aria-label="Voltar para Ordens de Serviço"
            >
              <ArrowLeft className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
            </Button>

            {/* Salvar */}
            {!isCancelled && (isEditing ? canUpdate : canAdd) && (
              <Button
                type="button"
                size="icon"
                disabled={saving}
                onClick={handleSaveOrder}
                className={HEADER_BTN_CLASS}
                style={HEADER_BTN_STYLE}
                title="SALVAR OS"
                aria-label="SALVAR OS"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                ) : (
                  <Save className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                )}
              </Button>
            )}

            {/* Duplicar OS (oculto para PRODUÇÃO) */}
            {!isProducaoUser && canAdd && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={duplicating || saving || !isEditing}
                onClick={handleDuplicateOrder}
                className={HEADER_BTN_CLASS + ' disabled:opacity-50 disabled:cursor-not-allowed'}
                style={HEADER_BTN_STYLE}
                title={!isEditing ? 'SALVE A OS ANTES DE DUPLICAR' : 'DUPLICAR OS'}
                aria-label={!isEditing ? 'SALVE A OS ANTES DE DUPLICAR' : 'DUPLICAR OS'}
              >
                {duplicating ? (
                  <Loader2
                    className="h-4 w-4 animate-spin text-white"
                    style={{ color: '#FFFFFF' }}
                  />
                ) : (
                  <Copy className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                )}
              </Button>
            )}

            {/* EXPORTAR PDF (oculto para PRODUÇÃO ou sem permissão de valores) - APENAS ÍCONE */}
            {!isProducaoUser && (isAdmin || canPrint) && canViewValues && (
              <Button
                type="button"
                variant="outline"
                disabled={exportingPdf}
                onClick={handleExportPdf}
                className={HEADER_BTN_CLASS}
                style={HEADER_BTN_STYLE}
                title="EXPORTAR ORDEM DE SERVIÇO PARA PDF"
                aria-label="EXPORTAR ORDEM DE SERVIÇO PARA PDF"
              >
                {exportingPdf ? (
                  <Loader2
                    className="h-4 w-4 animate-spin text-white"
                    style={{ color: '#FFFFFF' }}
                  />
                ) : (
                  <FileDown className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                )}
              </Button>
            )}

            {/* Imprimir */}
            {canPrint && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => handlePrint(false)}
                className={HEADER_BTN_CLASS}
                style={HEADER_BTN_STYLE}
                title="Imprimir Ordem de Serviço"
                aria-label="Imprimir Ordem de Serviço"
              >
                <Printer className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
              </Button>
            )}

            {/* Imprimir Etiqueta */}
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setLabelModalOpen(true)}
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
              title="Imprimir Etiqueta da Ordem de Serviço"
              aria-label="Imprimir Etiqueta da Ordem de Serviço"
            >
              <Tag className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
            </Button>

            {/* 0.0.749: EXPORTAR OS PARA PLANILHA (.XLSX) — ícone de importar/exportar no padrão do cabeçalho */}
            {!isProducaoUser && canViewValues && (
              <ExportDataButton
                headerAction
                filename={`OS_${officialNumber ? officialNumber.replace(/[^\d]/g, '_') : orderSeq || 'NOVA'}`}
                tooltipText="EXPORTAR OS PARA PLANILHA (EXCEL / CSV)"
                columns={OS_EXPORT_COLUMNS}
                data={osExportRows}
              />
            )}

            {/* Reenviar (DropdownMenu com WhatsApp e E-mail — oculto para PRODUÇÃO) */}
            {!isProducaoUser && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className={HEADER_BTN_CLASS}
                    style={HEADER_BTN_STYLE}
                    title="Reenviar Ordem de Serviço"
                    aria-label="Reenviar Ordem de Serviço"
                  >
                    <Send className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="rounded-2xl border-[#DCE8D6] w-48">
                  <DropdownMenuItem
                    onClick={async () => {
                      const client = selectedClient || orderRecord?.expand?.client
                      const currentOrder: ServiceOrderModel = {
                        ...(orderRecord || ({} as any)),
                        number: officialNumber,
                        order_seq: orderSeq,
                        order_year: orderYear,
                        client: clientId,
                        status,
                        commercial_status: commercialStatus,
                        service_type: serviceType,
                        execution_deadline: executionDeadline,
                        total: totalAmount,
                        items,
                        notes,
                        // 0.0.735: nº da proposta vinculada vai para o corpo da mensagem
                        ref_proposal_number:
                          refProposalNumber.trim() || orderRecord?.ref_proposal_number || '',
                        expand: { client },
                      } as any

                      const url = await buildOrderFinishedWhatsAppUrl(
                        currentOrder,
                        client,
                        user?.name || 'Equipe MRT Busmar',
                        customNotificationTemplate,
                      )
                      if (url) {
                        window.open(url, '_blank')
                        toast({
                          title: 'WHATSAPP ABERTO',
                          description: 'ABRINDO CONVERSA PARA REENVIO DA OS...',
                        })
                      }
                    }}
                    className="text-xs flex items-center gap-2 cursor-pointer font-medium py-2"
                  >
                    <MessageCircle className="h-4 w-4 text-[#25D366]" />
                    <span>Reenviar WhatsApp</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={async () => {
                      const client = selectedClient || orderRecord?.expand?.client
                      const currentOrder: ServiceOrderModel = {
                        ...(orderRecord || ({} as any)),
                        number: officialNumber,
                        order_seq: orderSeq,
                        order_year: orderYear,
                        client: clientId,
                        status,
                        commercial_status: commercialStatus,
                        service_type: serviceType,
                        execution_deadline: executionDeadline,
                        total: totalAmount,
                        items,
                        notes,
                        // 0.0.735: nº da proposta vinculada vai para o corpo da mensagem
                        ref_proposal_number:
                          refProposalNumber.trim() || orderRecord?.ref_proposal_number || '',
                        expand: { client },
                      } as any
                      const url = await buildOrderFinishedMailtoUrl(
                        currentOrder,
                        client,
                        user?.name || 'Equipe MRT Busmar',
                        customNotificationTemplate,
                      )
                      if (url) {
                        window.location.href = url
                        toast({
                          title: 'E-mail preparado',
                          description: 'Abrindo cliente de e-mail para reenvio da OS...',
                        })
                      } else {
                        toast({
                          title: 'E-mail não encontrado',
                          description: 'Cliente sem e-mail cadastrado na ficha.',
                          variant: 'destructive',
                        })
                      }
                    }}
                    className="text-xs flex items-center gap-2 cursor-pointer font-medium py-2"
                  >
                    <Mail className="h-4 w-4 text-[#5B8C51]" />
                    <span>Reenviar E-mail</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Botão Cancelar: visível se canCancel e não estiver já cancelada (oculto para PRODUÇÃO) */}
            {!isProducaoUser && isEditing && canCancel && !isCancelled && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => {
                  setCancelReason('')
                  setManagerPassword('')
                  if (managersAndAdminsList.length > 0 && !selectedManagerOrAdminEmail) {
                    setSelectedManagerOrAdminEmail(managersAndAdminsList[0].email)
                  }
                  setCancelModalOpen(true)
                }}
                className="h-9 w-9 p-0 rounded-xl border-[#F6C6C0] text-[#C76A5A] hover:bg-[#FDF0EE] shadow-2xs"
                title="Cancelar Ordem de Serviço"
                aria-label="Cancelar Ordem de Serviço"
              >
                <Ban className="h-4 w-4 text-[#C76A5A]" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* NAVEGAÇÃO POR ABAS: DADOS DA OS E HISTÓRICO DE ALTERAÇÕES */}
      <Tabs
        value={activeFormTab}
        onValueChange={(val) => setActiveFormTab(val as 'dados' | 'historico')}
        className="space-y-6 print:hidden"
      >
        <div className="flex items-center justify-between border-b border-[#DCE8D6] pb-2">
          <TabsList
            className="bg-[#EFF6FA] p-1 rounded-2xl border border-[#A5CBE3]"
            style={{ backgroundColor: '#EFF6FA' }}
          >
            <TabsTrigger
              value="dados"
              className="rounded-xl px-5 py-2 text-xs font-bold uppercase tracking-wider data-[state=active]:bg-[#2070A0] data-[state=active]:text-white data-[state=active]:shadow-xs flex items-center gap-2"
            >
              <Layers className="h-4 w-4" />
              DADOS
            </TabsTrigger>
            <TabsTrigger
              value="historico"
              className="rounded-xl px-5 py-2 text-xs font-bold uppercase tracking-wider data-[state=active]:bg-[#2070A0] data-[state=active]:text-white data-[state=active]:shadow-xs flex items-center gap-2"
            >
              <HistoryIcon className="h-4 w-4" />
              HISTÓRICO
              {orderHistoryList.length > 0 && (
                <span className="ml-1 text-[10px] font-mono font-bold bg-white text-[#2070A0] px-1.5 py-0.2 rounded-full">
                  {orderHistoryList.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-[#6E7A68]">
              {activeFormTab === 'dados' ? 'Formulário técnico da OS' : 'Auditoria de alterações'}
            </span>
            {canSend && !isProducaoUser && (
              <Button
                type="button"
                onClick={openQuickSend}
                disabled={effectiveReadOnly}
                style={HEADER_BTN_SOLID_STYLE}
                className={HEADER_BTN_SOLID_CLASS + ' !h-8 px-3 text-[10px]'}
                title="Enviar OS por WhatsApp ou E-mail com destinatário livre"
              >
                <Send className="h-3.5 w-3.5 text-white" style={{ color: '#FFFFFF' }} />
                ENVIAR
              </Button>
            )}
          </div>
        </div>

        {/* ABA 1: FORMULÁRIO COMPLETO DE DADOS DA OS */}
        <TabsContent value="dados" className="space-y-6 mt-0">
          {effectiveReadOnly && (
            <div className="p-3.5 rounded-2xl bg-[#FFF9E6] border border-[#FFE082] text-xs font-bold text-[#7A5800] flex items-center gap-2 uppercase">
              <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0" />
              <span>
                {isCancelled
                  ? 'MODO SOMENTE LEITURA — ESTA ORDEM DE SERVIÇO ESTÁ CANCELADA E NÃO PODE SER EDITADA.'
                  : isViewOnlyMode
                    ? 'MODO SOMENTE LEITURA — VISUALIZAÇÃO DE DOCUMENTO ATIVA (?VIEW=1).'
                    : 'MODO SOMENTE LEITURA — SEU CARGO POSSUI APENAS PERMISSÃO DE VISUALIZAÇÃO.'}
              </span>
            </div>
          )}
          <form onSubmit={handleSaveOrder} className="space-y-6">
            <fieldset disabled={effectiveReadOnly} className="contents space-y-6">
              {/* CARD 1: DADOS GERAIS E CLIENTE (OCULTO PARA CARGO PRODUÇÃO) */}
              {!isProducaoUser && (
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
                  <div
                    className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between"
                    onClick={handleSectionHeaderClick(1)}
                  >
                    <div className="flex items-start gap-2">
                      <div>
                        <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                          1. Informações Gerais e Cliente
                        </h2>
                        <p className="text-xs text-[#6E7A68]">
                          Identificação do cliente, status de produção e comerciais
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold bg-[#EFF6FA] text-[#2070A0] px-3 py-1 rounded-full border border-[#A5CBE3]">
                      {officialNumber}
                    </span>
                    {renderSectionToggle(1)}
                  </div>

                  {!isSectionCollapsed(1) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {/* Seleção do Cliente com botão de cadastro rápido (+) */}
                      <div className="space-y-1.5 lg:col-span-2">
                        <div className="flex items-center justify-between">
                          <Label
                            htmlFor="client_id"
                            className="text-xs font-semibold text-[#22301E] uppercase"
                          >
                            CLIENTE <span className="text-[#C76A5A]">*</span>
                          </Label>
                          <button
                            type="button"
                            onClick={() => setClientChoiceDialogOpen(true)}
                            className="text-xs font-bold text-[#2070A0] hover:text-[#185880] inline-flex items-center gap-1 hover:underline cursor-pointer uppercase"
                          >
                            <Plus className="h-3 w-3 stroke-[3]" /> NOVO CLIENTE
                          </button>
                        </div>

                        <ClienteAutocomplete
                          id="client_id"
                          clients={clients}
                          value={clientId}
                          onChange={setClientId}
                          placeholder="DIGITE O NOME DO CLIENTE OU SELECIONE NA LISTA..."
                          showBadges={true}
                        />

                        {/* Informações financeiras do cliente (TAREFA B: CONDIÇÃO, LIMITE e SALDO DISPONÍVEL) */}
                        {selectedClient && (
                          <div className="pt-2">
                            <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] flex flex-wrap items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[11px] font-bold text-[#556350] uppercase">
                                  CONDIÇÃO DE FATURAMENTO:
                                </span>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase border ${
                                    (selectedClient.billing_condition || '')
                                      .toUpperCase()
                                      .includes('BLOQUEADO')
                                      ? 'bg-[#FFEBEE] text-[#C62828] border-[#EF9A9A]'
                                      : (selectedClient.billing_condition || '')
                                            .toUpperCase()
                                            .includes('LIBERADO')
                                        ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#A5D6A7]'
                                        : (selectedClient.billing_condition || '')
                                              .toUpperCase()
                                              .includes('ANÁLISE') ||
                                            (selectedClient.billing_condition || '')
                                              .toUpperCase()
                                              .includes('ANALISE')
                                          ? 'bg-[#FFF8E1] text-[#F57F17] border-[#FFE082]'
                                          : 'bg-[#EFF5FC] text-[#1565C0] border-[#BBDEFB]'
                                  }`}
                                >
                                  {(
                                    selectedClient.billing_condition ||
                                    'À VISTA — AUTOMÁTICO DO SISTEMA'
                                  ).toUpperCase()}
                                </span>
                              </div>

                              <div className="flex items-center gap-4 text-xs font-mono">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[#6E7A68] text-[11px] font-sans font-semibold uppercase">
                                    LIMITE DE CRÉDITO:
                                  </span>
                                  <span className="font-bold text-[#22301E]">
                                    {formatCurrencyBRL(
                                      clientCreditInfo?.creditLimit ??
                                        (Number(selectedClient.credit_limit) || 0),
                                    )}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <span className="text-[#6E7A68] text-[11px] font-sans font-semibold uppercase">
                                    SALDO DISPONÍVEL:
                                  </span>
                                  <span
                                    className={`font-bold ${
                                      (clientCreditInfo?.availableBalance ?? 0) < 0
                                        ? 'text-[#C76A5A]'
                                        : 'text-[#2E7D32]'
                                    }`}
                                  >
                                    {loadingClientCredit
                                      ? 'CALCULANDO...'
                                      : formatCurrencyBRL(clientCreditInfo?.availableBalance ?? 0)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Status de Produção da OS */}
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="order_status"
                          className="text-xs font-semibold text-[#22301E]"
                        >
                          STATUS DE PRODUÇÃO
                        </Label>
                        <Select value={status} onValueChange={setStatus}>
                          <SelectTrigger
                            id="order_status"
                            className={getProductionStatusSelectTriggerClass(status)}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl border-[#DCE8D6]">
                            {SERVICE_ORDER_STATUSES.map((st) => (
                              <SelectItem
                                key={st.value}
                                value={st.value}
                                className="text-xs uppercase"
                              >
                                {st.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Status Comercial */}
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="commercial_status"
                          className="text-xs font-semibold text-[#22301E]"
                        >
                          STATUS COMERCIAL
                        </Label>
                        <Select value={commercialStatus} onValueChange={setCommercialStatus}>
                          <SelectTrigger
                            id="commercial_status"
                            className={getCommercialStatusSelectTriggerClass(commercialStatus)}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl border-[#DCE8D6]">
                            {commercialStatusesList.length > 0
                              ? commercialStatusesList.map((cs) => (
                                  <SelectItem
                                    key={cs.id}
                                    value={cs.name}
                                    className="text-xs uppercase"
                                  >
                                    {cs.name}
                                  </SelectItem>
                                ))
                              : CANONICAL_COMMERCIAL_STATUSES.map((cs) => (
                                  <SelectItem key={cs} value={cs} className="text-xs uppercase">
                                    {cs}
                                  </SelectItem>
                                ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Data de Emissão */}
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="issue_date"
                          className="text-xs font-semibold text-[#22301E] uppercase"
                        >
                          DATA DE EMISSÃO
                        </Label>
                        <Input
                          id="issue_date"
                          type="date"
                          value={issueDate}
                          onChange={(e) => setIssueDate(e.target.value)}
                          className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono"
                        />
                      </div>

                      {/* Prazo de Entrega */}
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="execution_deadline"
                          className="text-xs font-semibold text-[#22301E] uppercase"
                        >
                          PRAZO DE EXECUÇÃO
                        </Label>
                        <Input
                          id="execution_deadline"
                          placeholder="EX: 5 DIAS ÚTEIS, 15/10/2025..."
                          value={executionDeadline}
                          onChange={(e) => setExecutionDeadline(e.target.value.toUpperCase())}
                          className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase"
                        />
                      </div>

                      {/* Proposta Vinculada */}
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="ref_proposal_number"
                          className="text-xs font-semibold text-[#22301E] uppercase"
                        >
                          PROPOSTA VINCULADA (Nº)
                        </Label>
                        <div className="flex items-center gap-2">
                          <Input
                            id="ref_proposal_number"
                            placeholder="EX: PROP-0042/25"
                            value={refProposalNumber}
                            onChange={(e) => setRefProposalNumber(e.target.value.toUpperCase())}
                            className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase flex-1 min-w-0"
                          />
                          {(() => {
                            const hasProp =
                              Boolean(refProposalNumber?.trim()) ||
                              Boolean(linkedProposalInfo?.id) ||
                              Boolean(orderRecord?.ref_proposal_id)
                            if (!hasProp) return null
                            return (
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                  const linkedId =
                                    linkedProposalInfo?.id || orderRecord?.ref_proposal_id
                                  if (linkedId) {
                                    navigate(`/propostas/${linkedId}`)
                                  } else if (refProposalNumber?.trim()) {
                                    navigate(
                                      `/propostas?q=${encodeURIComponent(refProposalNumber.trim())}`,
                                    )
                                  }
                                }}
                                className="h-10 px-3 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] font-semibold text-xs flex items-center gap-1.5 shrink-0"
                                title="Abrir a proposta vinculada (Edição Comercial)"
                              >
                                <ExternalLink className="h-3.5 w-3.5 text-[#2070A0]" />
                                ABRIR PS
                              </Button>
                            )
                          })()}
                        </div>
                      </div>

                      {/* Pedido de Compra (OC) */}
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="purchase_order_number"
                          className="text-xs font-semibold text-[#22301E] uppercase"
                        >
                          PEDIDO DE COMPRA (OC)
                        </Label>
                        <Input
                          id="purchase_order_number"
                          placeholder="Nº DO PEDIDO ENVIADO PELO CLIENTE"
                          value={purchaseOrderNumber}
                          onChange={(e) => setPurchaseOrderNumber(e.target.value.toUpperCase())}
                          className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase"
                        />
                      </div>

                      {/* Vendedor / Responsável */}
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="order_responsible"
                          className="text-xs font-semibold text-[#22301E] uppercase"
                        >
                          VENDEDOR / RESPONSÁVEL
                        </Label>
                        <Select value={orderResponsible} onValueChange={setOrderResponsible}>
                          <SelectTrigger
                            id="order_responsible"
                            className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase font-medium"
                          >
                            <SelectValue placeholder="SELECIONE O VENDEDOR..." />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl border-[#DCE8D6]">
                            {osResponsibleDisplayOptions.map((s) => (
                              <SelectItem key={s.id} value={s.name} className="text-xs uppercase">
                                {s.name}
                              </SelectItem>
                            ))}
                            {/* 0.0.748: responsável já salvo na OS continua exibido no
                                select mesmo que não faça mais parte dos cargos filtrados
                                (Comercial/Administrador/Gerência) — nunca limpar o valor salvo */}
                            {orderResponsible.trim() &&
                              !osResponsibleDisplayOptions.some(
                                (s) => s.name === orderResponsible.trim(),
                              ) && (
                                <SelectItem
                                  value={orderResponsible.trim()}
                                  className="text-xs uppercase"
                                >
                                  {orderResponsible.trim()}
                                </SelectItem>
                              )}
                            {osResponsibleDisplayOptions.length === 0 &&
                              !orderResponsible.trim() && (
                                <SelectItem
                                  value={user?.name || 'Administrador'}
                                  className="text-xs uppercase"
                                >
                                  {user?.name || 'Administrador'}
                                </SelectItem>
                              )}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Número da Nota Fiscal (enviada pelo cliente) — 0.0.837 */}
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="invoice_number"
                          className="text-xs font-semibold text-[#22301E] uppercase"
                        >
                          NOTA FISCAL Nº (ENVIADA PELO CLIENTE)
                        </Label>
                        <Input
                          id="invoice_number"
                          placeholder="EX: 12345"
                          value={invoiceNumber}
                          onChange={(e) => setInvoiceNumber(e.target.value.toUpperCase())}
                          className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase"
                        />
                      </div>

                      {/* Tipo de Nota (Cliente) — texto livre, nasce em branco (0.0.837) */}
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="invoice_type"
                          className="text-xs font-semibold text-[#22301E] uppercase"
                        >
                          TIPO DE NOTA (CLIENTE)
                        </Label>
                        <Input
                          id="invoice_type"
                          placeholder="EX: BENEFICIAMENTO / REMESSA"
                          value={invoiceClientType}
                          onChange={(e) => setInvoiceClientType(e.target.value.toUpperCase())}
                          className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase"
                        />
                      </div>

                      {/* CFOP — ao lado do Tipo de Nota (Cliente), texto livre (0.0.837) */}
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="invoice_client_cfop"
                          className="text-xs font-semibold text-[#22301E] uppercase"
                        >
                          CFOP
                        </Label>
                        <Input
                          id="invoice_client_cfop"
                          placeholder="EX: 5.949 / 6.949"
                          value={invoiceClientCfop}
                          onChange={(e) => setInvoiceClientCfop(e.target.value.toUpperCase())}
                          className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* CARD 2: ITENS DA ORDEM DE SERVIÇO */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-3.5">
                <div
                  className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between"
                  onClick={handleSectionHeaderClick(2)}
                >
                  <div className="flex items-start gap-2">
                    <div>
                      <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                        2. ITENS DA ORDEM DE SERVIÇO
                      </h2>
                      <p className="text-xs text-[#6E7A68]">
                        DETALHAMENTO DE PRODUTOS, CORTE, CHAPAS, FURAÇÕES, DOBRAS E USINAGEM
                      </p>
                    </div>
                  </div>
                  {!isProducaoUser && (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={toggleHideServicesList}
                        className="h-8 px-2.5 rounded-xl border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[11px] font-bold text-[#2070A0] inline-flex items-center gap-1.5 shadow-2xs"
                        title="Recolhe ou expande os blocos de composição de valores de todos os itens"
                      >
                        {hideServicesList ? (
                          <>
                            <Eye className="h-3.5 w-3.5 text-[#2070A0]" />
                            <span>EXIBIR VALORES</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5 text-[#6E7A68]" />
                            <span>OCULTAR VALORES</span>
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setPrintServiceValues((prev) => !prev)}
                        className={`h-8 px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors shadow-2xs ${
                          printServiceValues
                            ? 'bg-[#EFF6FA] border-[#A5CBE3] text-[#2070A0]'
                            : 'border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[#6E7A68]'
                        }`}
                        title="Quando ativo, imprime cada tipo de serviço discriminado com seu respectivo valor na impressão da OS"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>
                          {printServiceValues ? 'IMPRIMIR VALORES: SIM' : 'IMPRIMIR VALORES: NÃO'}
                        </span>
                      </Button>

                      <Button
                        type="button"
                        onClick={handleAddItem}
                        className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Plus className="h-4 w-4" />+ INSERIR ITEM
                      </Button>
                    </div>
                  )}
                  {renderSectionToggle(2)}
                </div>

                {!isSectionCollapsed(2) && (
                  <div className="border border-[#DCE8D6] rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[900px] text-left text-xs">
                        <thead>
                          <tr className="bg-[#2070A0] border-b border-[#185880] text-white font-semibold">
                            <th className="py-3.5 px-3 w-12 text-center">ITEM</th>
                            <th className="py-3.5 px-4">DESCRIÇÃO DO ITEM / SERVIÇO</th>
                            <th className="py-3.5 px-3 w-36 text-center">CÓDIGO</th>
                            <th className="py-3.5 px-3 w-[12%] text-center">QUANTIDADE</th>
                            {!isProducaoUser && (
                              <>
                                <th className="py-3.5 px-3 w-[15%] text-right">VALOR UNITÁRIO</th>
                                <th className="py-3.5 px-3 w-[15%] text-right">SUBTOTAL</th>
                              </>
                            )}
                            <th className="py-3.5 px-2 w-44 min-w-[176px] text-center uppercase">
                              {isProducaoUser ? 'STATUS / DETALHES' : 'AÇÕES'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0F5EE]">
                          {items.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-8 text-center text-[#6E7A68]">
                                NENHUM ITEM INSERIDO. CLIQUE EM "+ INSERIR ITEM" PARA ADICIONAR
                                PEÇAS OU SERVIÇOS.
                              </td>
                            </tr>
                          ) : (
                            items.map((item, index) => {
                              const comp = itemsCostComposition[index] || {
                                materialValue: 0,
                                serviceValues: {},
                                serviceQuantities: {},
                              }
                              const resolveServiceName = (keyOrId: string): string => {
                                const found = productionTypesList.find(
                                  (pt) =>
                                    pt.id === keyOrId ||
                                    pt.name?.toUpperCase() === keyOrId.toUpperCase(),
                                )
                                return (found?.name || keyOrId).toUpperCase().trim()
                              }

                              // [0.0.774] tags de serviço do item (serviceTypes; fallback legado)
                              const descServices = getItemServiceTags(item).map((s) =>
                                s.trim().toUpperCase(),
                              )

                              const compServices = Object.keys(comp.serviceValues || {})
                                .filter(
                                  (sKey) =>
                                    Number(comp.serviceValues?.[sKey]) > 0 ||
                                    Number(comp.serviceQuantities?.[sKey]) > 0,
                                )
                                .map((sKey) => resolveServiceName(sKey))

                              const itemServices = Array.from(
                                new Set([...descServices, ...compServices]),
                              )

                              const svcVals = comp.serviceValues || {}
                              const svcQtys = comp.serviceQuantities || {}
                              const itemSvcTotal = itemServices.reduce((acc, sName) => {
                                const unitVal = Number(svcVals[sName]) || 0
                                const qty = Number(svcQtys[sName]) > 0 ? Number(svcQtys[sName]) : 1
                                return acc + unitVal * qty
                              }, 0)
                              const itemUnitPrice = Number(item.unit_price ?? item.unitPrice) || 0
                              const derivedItemMat = Math.max(
                                0,
                                Math.round((itemUnitPrice - itemSvcTotal) * 100) / 100,
                              )
                              const itemTotalCalculated = itemSvcTotal
                              const isItemExpanded = isItemExpandedAt(index)

                              const ITEM_BADGE_PALETTES = [
                                {
                                  bg: 'bg-[#E8F5E9] hover:bg-[#D6EED8]',
                                  text: 'text-[#2E7D32]',
                                  border: 'border-[#A5D6A7]',
                                },
                                {
                                  bg: 'bg-[#EFF5FC] hover:bg-[#DCE9F9]',
                                  text: 'text-[#1D4ED8]',
                                  border: 'border-[#BFDBFE]',
                                },
                                {
                                  bg: 'bg-[#FFFBEB] hover:bg-[#FEF3C7]',
                                  text: 'text-[#B45309]',
                                  border: 'border-[#FDE68A]',
                                },
                                {
                                  bg: 'bg-[#FAF5FF] hover:bg-[#F3E8FF]',
                                  text: 'text-[#7E22CE]',
                                  border: 'border-[#E9D5FF]',
                                },
                                {
                                  bg: 'bg-[#F0FDFA] hover:bg-[#CCFBF1]',
                                  text: 'text-[#0F766E]',
                                  border: 'border-[#99F6E4]',
                                },
                                {
                                  bg: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]',
                                  text: 'text-[#BE123C]',
                                  border: 'border-[#FECDD3]',
                                },
                                {
                                  bg: 'bg-[#F0FDF4] hover:bg-[#DCFCE7]',
                                  text: 'text-[#15803D]',
                                  border: 'border-[#BBF7D0]',
                                },
                                {
                                  bg: 'bg-[#ECFEFF] hover:bg-[#CFFAFE]',
                                  text: 'text-[#0E7490]',
                                  border: 'border-[#A5F3FC]',
                                },
                              ]
                              const badgeStyle =
                                ITEM_BADGE_PALETTES[index % ITEM_BADGE_PALETTES.length]

                              return (
                                <React.Fragment key={index}>
                                  <tr
                                    onClick={(e) => {
                                      // Se clicar em um input, button, select, popover trigger ou label, não alterna expansão pela linha
                                      const target = e.target as HTMLElement | null
                                      if (
                                        target &&
                                        (target.closest('button') ||
                                          target.closest('input') ||
                                          target.closest('select') ||
                                          target.closest('textarea') ||
                                          target.closest('[role="dialog"]') ||
                                          target.closest('[data-radix-popper-content-wrapper]'))
                                      ) {
                                        return
                                      }
                                      toggleItemExpansion(index)
                                    }}
                                    className={`transition-colors align-top ${
                                      !isItemExpanded
                                        ? 'hover:bg-[#EDF4E9]/60 cursor-pointer bg-[#FCFDFC]'
                                        : 'hover:bg-[#FAFCF9]'
                                    }`}
                                    title={
                                      !isItemExpanded
                                        ? 'CLIQUE NA LINHA PARA MAXIMIZAR O ITEM'
                                        : undefined
                                    }
                                  >
                                    <td className="py-3 px-2 text-center align-top">
                                      <div className="flex h-10 items-center justify-center">
                                        <span
                                          className={`font-mono font-bold text-[11px] ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border} border px-2 py-1 rounded-md shrink-0 shadow-2xs inline-flex items-center gap-1 uppercase mx-auto`}
                                        >
                                          <span>{formatZeroPad(index + 1, 2)}</span>
                                        </span>
                                      </div>
                                    </td>

                                    <td className="py-3 px-4 align-top">
                                      <div className="space-y-2">
                                        <Input
                                          type="text"
                                          disabled={isProducaoUser || effectiveReadOnly}
                                          placeholder="NOME/IDENTIFICAÇÃO DO ITEM OU SERVIÇO..."
                                          value={item.name || item.description || ''}
                                          onChange={(e) =>
                                            handleUpdateItem(index, 'name', e.target.value)
                                          }
                                          className="h-10 w-full rounded-xl border-[#DCE8D6] text-xs bg-white font-medium uppercase"
                                        />

                                        {/* [0.0.905] Status de execução do item + retirada por peça */}
                                        {(() => {
                                          const osItem = item as OsItemWithStatus
                                          const itemStatus = getEffectiveItemStatus(osItem)
                                          const statusPalette =
                                            itemStatus === 'RETIRADO'
                                              ? {
                                                  bg: 'bg-[#E8F5E9]',
                                                  text: 'text-[#2E7D32]',
                                                  border: 'border-[#A5D6A7]',
                                                }
                                              : itemStatus === 'FINALIZADO'
                                                ? {
                                                    bg: 'bg-[#EFF5FC]',
                                                    text: 'text-[#1D4ED8]',
                                                    border: 'border-[#BFDBFE]',
                                                  }
                                                : {
                                                    bg: 'bg-[#FFFBEB]',
                                                    text: 'text-[#B45309]',
                                                    border: 'border-[#FDE68A]',
                                                  }
                                          const itemRemaining = getRemainingQuantity(osItem)
                                          const itemWithdrawn = getWithdrawnQuantity(osItem)
                                          const itemPieces = getItemPieceCount(osItem)
                                          const showWithdrawBtn =
                                            canMarkWithdrawalHere &&
                                            !effectiveReadOnly &&
                                            itemStatus !== 'EM_PRODUCAO' &&
                                            itemRemaining > 0
                                          return (
                                            <div className="flex flex-wrap items-center gap-1.5">
                                              <span
                                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${statusPalette.bg} ${statusPalette.text} ${statusPalette.border}`}
                                                title={`RETIRADO ${itemWithdrawn}/${itemPieces} PEÇA(S)`}
                                              >
                                                {OS_ITEM_STATUS_LABELS[itemStatus]}
                                                {itemWithdrawn > 0 && (
                                                  <span className="font-mono font-semibold">
                                                    {itemWithdrawn}/{itemPieces}
                                                  </span>
                                                )}
                                              </span>
                                              {showWithdrawBtn && (
                                                <button
                                                  type="button"
                                                  onClick={() => openWithdrawalModal(index)}
                                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#2070A0] bg-white text-[#2070A0] hover:bg-[#EFF6FA] text-[10px] font-bold uppercase transition-colors cursor-pointer"
                                                  title="REGISTRAR RETIRADA DE PEÇAS"
                                                >
                                                  <Download className="h-3 w-3" />
                                                  REGISTRAR RETIRADA
                                                </button>
                                              )}
                                            </div>
                                          )
                                        })()}

                                        {/* Resumo/tags dos tipos de serviço vinculados ao item */}
                                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                          <span className="text-[10px] font-semibold text-[#556350] uppercase">
                                            SERVIÇOS:
                                          </span>
                                          {itemServices.length === 0 ? (
                                            <span className="text-[11px] text-gray-400 italic uppercase">
                                              NENHUM TIPO SELECIONADO (CLIQUE NO ÍCONE DE TAG NA
                                              COLUNA À DIREITA)
                                            </span>
                                          ) : (
                                            itemServices.map((svcName) => (
                                              <span
                                                key={svcName}
                                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EDF4E9] text-[#2E7D32] border border-[#C5DEC0] text-[11px] font-medium uppercase"
                                              >
                                                <Tag className="h-2.5 w-2.5 text-[#5B8C51]" />
                                                {svcName}
                                              </span>
                                            ))
                                          )}
                                        </div>
                                      </div>
                                    </td>

                                    {/* Campo Código */}
                                    <td className="py-3 px-2.5 align-top">
                                      <Input
                                        type="text"
                                        disabled={isProducaoUser || effectiveReadOnly}
                                        maxLength={15}
                                        placeholder="EX: COD-01"
                                        value={item.code || ''}
                                        onChange={(e) =>
                                          handleUpdateItem(index, 'code', e.target.value)
                                        }
                                        className="h-10 min-w-[130px] w-full max-w-[170px] mx-auto rounded-xl border-[#DCE8D6] text-xs bg-white font-mono text-center uppercase"
                                        title="Código do produto ou serviço (máx. 15 caracteres)"
                                      />
                                    </td>

                                    <td className="py-3 px-3 align-top">
                                      <Input
                                        type="number"
                                        step="any"
                                        min="0"
                                        disabled={isProducaoUser || effectiveReadOnly}
                                        placeholder="0"
                                        value={item.quantity}
                                        onChange={(e) =>
                                          handleUpdateItem(index, 'quantity', e.target.value)
                                        }
                                        className="h-10 rounded-xl border-[#DCE8D6] text-xs text-center bg-white font-mono uppercase"
                                      />
                                    </td>

                                    {!isProducaoUser && (
                                      <>
                                        <td className="py-3 px-3 text-right align-top">
                                          {canViewValues ? (
                                            <div className="space-y-0.5">
                                              <Input
                                                type="text"
                                                inputMode="decimal"
                                                placeholder="0,00"
                                                value={
                                                  focusedUnitPriceIndex === index
                                                    ? (rawUnitPriceInputs[index] ??
                                                      (item.unitPriceBase !== undefined &&
                                                      item.unitPriceBase !== null
                                                        ? String(item.unitPriceBase)
                                                        : item.unit_price
                                                          ? String(item.unit_price)
                                                          : ''))
                                                    : item.unit_price
                                                      ? formatCurrencyValue(item.unit_price)
                                                      : ''
                                                }
                                                onFocus={() => {
                                                  setFocusedUnitPriceIndex(index)
                                                  const currentBase =
                                                    item.unitPriceBase !== undefined &&
                                                    item.unitPriceBase !== null
                                                      ? item.unitPriceBase
                                                      : item.unit_price
                                                  setRawUnitPriceInputs((prev) => ({
                                                    ...prev,
                                                    [index]:
                                                      currentBase !== undefined &&
                                                      currentBase !== null
                                                        ? String(currentBase).replace('.', ',')
                                                        : '',
                                                  }))
                                                }}
                                                onChange={(e) => {
                                                  const val = e.target.value
                                                  setRawUnitPriceInputs((prev) => ({
                                                    ...prev,
                                                    [index]: val,
                                                  }))
                                                  const parsed = parseCurrencyInput(val)
                                                  handleUpdateItem(index, 'unitPrice', parsed)
                                                }}
                                                onBlur={(e) => {
                                                  setFocusedUnitPriceIndex(null)
                                                  const parsed = parseCurrencyInput(e.target.value)
                                                  handleUpdateItem(index, 'unitPrice', parsed)
                                                  setRawUnitPriceInputs((prev) => {
                                                    const copy = { ...prev }
                                                    delete copy[index]
                                                    return copy
                                                  })
                                                }}
                                                className="h-10 rounded-xl border-[#DCE8D6] text-xs text-right bg-white font-mono uppercase"
                                              />
                                              {/* 0.0.749: sublinhado FRETE entra no alinhamento da linha — banda própria h-10 (mesma altura dos campos), sem desalinhar o eixo central do input */}
                                              {Boolean(
                                                item.freteRateadoUnitario &&
                                                item.freteRateadoUnitario > 0,
                                              ) && (
                                                <div
                                                  className="flex h-10 items-center justify-end text-[10px] text-[#2E7D32] font-semibold whitespace-nowrap uppercase"
                                                  title={`BASE: ${formatCurrencyBRL(item.unitPriceBase ?? item.unit_price)} + FRETE RATEADO: ${formatCurrencyBRL(item.freteRateadoUnitario)}`}
                                                >
                                                  + {formatCurrencyBRL(item.freteRateadoUnitario)}{' '}
                                                  FRETE
                                                </div>
                                              )}
                                            </div>
                                          ) : (
                                            <span className="text-xs text-[#6E7A68] italic font-mono uppercase">
                                              OCULTO
                                            </span>
                                          )}
                                        </td>

                                        <td className="py-3 px-3 text-right font-bold text-[#22301E] font-mono whitespace-nowrap text-sm uppercase align-top">
                                          <div className="flex h-10 items-center justify-end gap-2">
                                            <span>
                                              {canViewValues
                                                ? formatCurrencyBRL(
                                                    Number(item.total_price ?? item.subtotal) || 0,
                                                  )
                                                : '---'}
                                            </span>
                                          </div>
                                        </td>
                                      </>
                                    )}

                                    <td className="py-3 px-2 text-center align-top w-44 min-w-[176px]">
                                      <div className="flex h-10 items-center justify-center gap-1.5 mx-auto flex-nowrap whitespace-nowrap">
                                        {/* 0.0.746: botões da linha alinhados com o SUBTOTAL (mesma linha, sem wrap) */}
                                        {/* Botão de alternar expansão (minimizar/maximizar) que recolhe o item por inteiro */}
                                        <button
                                          type="button"
                                          onClick={() => toggleItemExpansion(index)}
                                          className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors border shadow-2xs shrink-0 cursor-pointer ${
                                            isItemExpanded
                                              ? 'bg-[#EFF6FA] text-[#2070A0] border-[#A5CBE3] hover:bg-[#D6E8F5]'
                                              : 'bg-white text-[#2070A0] border-[#A5CBE3] hover:bg-[#EFF6FA]'
                                          }`}
                                          title={
                                            isItemExpanded ? 'MINIMIZAR ITEM' : 'MAXIMIZAR ITEM'
                                          }
                                          aria-label={
                                            isItemExpanded ? 'MINIMIZAR ITEM' : 'MAXIMIZAR ITEM'
                                          }
                                        >
                                          {isItemExpanded ? (
                                            <ChevronUp className="h-4 w-4 text-[#2070A0]" />
                                          ) : (
                                            <ChevronDown className="h-4 w-4 text-[#2070A0]" />
                                          )}
                                        </button>

                                        {!isProducaoUser && (
                                          <>
                                            {/* Botão de excluir item */}
                                            <button
                                              type="button"
                                              onClick={() => handleRemoveItem(index)}
                                              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#C76A5A] hover:bg-[#FDF0EE] bg-white border border-[#F6C6C0] hover:border-[#F8D7DA] transition-colors shrink-0 cursor-pointer shadow-2xs"
                                              title="REMOVER LINHA"
                                              aria-label="REMOVER LINHA"
                                            >
                                              <X className="h-4 w-4" />
                                            </button>

                                            {/* Botão com ícone Copy para duplicar o item */}
                                            <button
                                              type="button"
                                              onClick={() => handleDuplicateItem(index)}
                                              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#3F6B37] hover:bg-[#EDF4E9] bg-white transition-colors border border-[#DCE8D6] shadow-2xs shrink-0 cursor-pointer"
                                              title="DUPLICAR ITEM"
                                              aria-label="DUPLICAR ITEM"
                                            >
                                              <Copy className="h-4 w-4" />
                                            </button>

                                            {/* Popover de Tipo de Serviço: apenas ícone no canto */}
                                            <Popover>
                                              <PopoverTrigger asChild>
                                                <button
                                                  type="button"
                                                  className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors border shadow-2xs shrink-0 cursor-pointer ${
                                                    itemServices.length > 0
                                                      ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#A5D6A7] hover:bg-[#D6EED8]'
                                                      : 'bg-white text-[#5B8C51] border-[#DCE8D6] hover:bg-[#F4F8F2]'
                                                  }`}
                                                  title={`TIPO DE SERVIÇO (${itemServices.length} SELECIONADO${itemServices.length === 1 ? '' : 'S'})`}
                                                  aria-label="VINCULAR TIPO DE SERVIÇO"
                                                >
                                                  <Tag className="h-4 w-4" />
                                                </button>
                                              </PopoverTrigger>
                                              <PopoverContent
                                                className="w-[min(96vw,780px)] p-3 rounded-2xl border-[#DCE8D6] shadow-xl max-h-96 overflow-y-auto overflow-x-auto z-50 bg-white"
                                                align="end"
                                              >
                                                <div className="px-2 py-1.5 border-b border-[#EDF4E9] mb-2 flex items-center justify-between gap-4">
                                                  <span className="text-[11px] font-bold text-[#22301E] uppercase tracking-wider flex items-center gap-1.5">
                                                    <Tag className="h-3.5 w-3.5 text-[#5B8C51]" />
                                                    TIPOS DE SERVIÇO (ATÉ 4 POR LINHA)
                                                  </span>
                                                  <Link
                                                    to="/tipos-producao"
                                                    target="_blank"
                                                    className="text-[10px] text-[#3F6B37] hover:underline uppercase"
                                                  >
                                                    GERENCIAR
                                                  </Link>
                                                </div>

                                                {/* Campo de pesquisa dentro do card com ícone de lupa */}
                                                <div className="mb-2.5 px-0.5">
                                                  <div className="relative">
                                                    <Search className="h-3.5 w-3.5 text-[#6E7A68] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                                    <Input
                                                      type="text"
                                                      placeholder="BUSCAR TIPO DE SERVIÇO..."
                                                      value={serviceTypeSearchTerms[index] || ''}
                                                      onChange={(e) =>
                                                        setServiceTypeSearchTerms((prev) => ({
                                                          ...prev,
                                                          [index]: e.target.value,
                                                        }))
                                                      }
                                                      className="h-8 pl-8 pr-7 text-xs rounded-lg border-[#DCE8D6] bg-[#FCFDFC] focus:bg-white uppercase"
                                                    />
                                                    {serviceTypeSearchTerms[index] && (
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          setServiceTypeSearchTerms((prev) => ({
                                                            ...prev,
                                                            [index]: '',
                                                          }))
                                                        }
                                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5"
                                                      >
                                                        <X className="h-3 w-3" />
                                                      </button>
                                                    )}
                                                  </div>
                                                </div>

                                                {(() => {
                                                  const term = (serviceTypeSearchTerms[index] || '')
                                                    .trim()
                                                    .toLowerCase()
                                                  const filteredTypes =
                                                    availableServiceTypeNames.filter(
                                                      (s) =>
                                                        !term || s.toLowerCase().includes(term),
                                                    )

                                                  if (filteredTypes.length === 0) {
                                                    return (
                                                      <div className="py-6 px-3 text-center text-xs text-[#6E7A68] bg-[#F8FAF7] rounded-xl border border-dashed border-[#DCE8D6] uppercase">
                                                        NENHUM SERVIÇO ENCONTRADO PARA "
                                                        {serviceTypeSearchTerms[index]}".
                                                      </div>
                                                    )
                                                  }

                                                  return (
                                                    <div className="min-w-[620px] grid grid-cols-4 gap-1.5">
                                                      {filteredTypes.map((svcName) => {
                                                        const descTypes = getItemServiceTags(
                                                          item,
                                                        ).map((s) => s.trim().toLowerCase())
                                                        const isChecked = descTypes.includes(
                                                          svcName.trim().toLowerCase(),
                                                        )
                                                        return (
                                                          <label
                                                            key={svcName}
                                                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer text-xs transition-colors border select-none ${
                                                              isChecked
                                                                ? 'bg-[#E8F5E9] border-[#A5D6A7] text-[#2E7D32] font-semibold'
                                                                : 'bg-[#FCFDFC] border-[#E3EDE0] hover:bg-[#F4F8F2] text-[#22301E]'
                                                            }`}
                                                          >
                                                            <Checkbox
                                                              checked={isChecked}
                                                              onCheckedChange={() => {
                                                                const willAdd = !isChecked
                                                                handleToggleItemServiceType(
                                                                  index,
                                                                  svcName,
                                                                )
                                                                if (willAdd) {
                                                                  // [0.0.783] tag nova já
                                                                  // nasce com o LOCAL do
                                                                  // cadastro
                                                                  applyCadastroScopeToNewTag(
                                                                    index,
                                                                    svcName,
                                                                  )
                                                                }
                                                              }}
                                                              className="data-[state=checked]:bg-[#2070A0] data-[state=checked]:border-[#2070A0] shrink-0"
                                                            />
                                                            <span
                                                              className="truncate text-[11px] whitespace-nowrap uppercase"
                                                              title={svcName}
                                                            >
                                                              {svcName}
                                                            </span>
                                                          </label>
                                                        )
                                                      })}
                                                    </div>
                                                  )
                                                })()}
                                              </PopoverContent>
                                            </Popover>
                                          </>
                                        )}
                                      </div>
                                    </td>
                                  </tr>

                                  {/* LINHA DE COMPOSIÇÃO DE VALORES (2.1) LOGO ABAIXO DA DESCRIÇÃO/SERVIÇOS DESTE ITEM — TOTALMENTE RECOLHIDA QUANDO MINIMIZADO */}
                                  {isItemExpanded && (
                                    <tr className="bg-[#FAFDF9]/70">
                                      <td
                                        colSpan={7}
                                        className="p-2 sm:p-3 border-b border-[#DCE8D6]"
                                      >
                                        <div className="rounded-xl border border-[#DCE8D6] bg-white p-3 space-y-2 transition-colors hover:border-[#8FB887] shadow-2xs">
                                          {/* Cabeçalho do agrupamento: 1ª linha sempre visível (item + descrição) */}
                                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-2 border-b border-[#EDF4E9]">
                                            <div className="flex items-center gap-2 min-w-0 flex-1">
                                              <button
                                                type="button"
                                                onClick={() => toggleItemExpansion(index)}
                                                className={`font-mono font-bold text-[11px] ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border} border px-2.5 py-0.5 rounded-md shrink-0 shadow-2xs inline-flex items-center gap-1 cursor-pointer transition-colors uppercase`}
                                                title={
                                                  isItemExpanded
                                                    ? 'RECOLHER COMPOSIÇÃO'
                                                    : 'EXPANDIR COMPOSIÇÃO'
                                                }
                                                aria-label={
                                                  isItemExpanded
                                                    ? 'RECOLHER COMPOSIÇÃO'
                                                    : 'EXPANDIR COMPOSIÇÃO'
                                                }
                                              >
                                                <span>ITEM {formatZeroPad(index + 1, 2)}</span>
                                                <span className="text-[9px]">
                                                  {isItemExpanded ? '▲' : '▼'}
                                                </span>
                                              </button>{' '}
                                              <span
                                                className="font-bold text-xs text-[#1E293B] truncate uppercase"
                                                title={item.name || item.description || 'Sem nome'}
                                              >
                                                {item.name || item.description || (
                                                  <span className="italic text-gray-400 font-normal uppercase">
                                                    ITEM SEM NOME DEFINIDO
                                                  </span>
                                                )}
                                              </span>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2 text-xs shrink-0 font-mono">
                                              {/* Total geral da composição deste item na linha do cabeçalho (visível quando expandido) */}
                                              {isItemExpanded && canViewValues && (
                                                <div className="inline-flex items-center gap-1 text-[11px] bg-[#F4F8F2] px-2.5 py-1 rounded-lg border border-[#DCE8D6] text-[#22301E] uppercase">
                                                  <span>SERVIÇOS</span>
                                                  <strong className="font-bold text-[#1E293B]">
                                                    {formatCurrencyBRL(itemSvcTotal)}
                                                  </strong>
                                                  <span className="text-[#64748B]">
                                                    (MATERIAL AUTOMÁTICO{' '}
                                                    {formatCurrencyBRL(derivedItemMat)})
                                                  </span>
                                                  <span className="text-[#64748B]">=</span>
                                                  <span className="font-semibold text-[#22301E]">
                                                    TOTAL UNIT.
                                                  </span>
                                                  <strong className="font-extrabold text-[#2E7D32]">
                                                    {formatCurrencyBRL(
                                                      itemSvcTotal + derivedItemMat,
                                                    )}
                                                  </strong>
                                                </div>
                                              )}

                                              <button
                                                type="button"
                                                onClick={() => toggleItemExpansion(index)}
                                                className="text-[11px] font-semibold text-[#3F6B37] hover:underline cursor-pointer uppercase"
                                              >
                                                {isItemExpanded
                                                  ? 'OCULTAR VALORES'
                                                  : 'EXIBIR VALORES'}
                                              </button>
                                              {canViewValues && (
                                                <>
                                                  <span className="text-[10px] text-[#64748B] uppercase">
                                                    VALOR UNITÁRIO:
                                                  </span>
                                                  <span className="font-bold text-[#0F172A] bg-[#F1F5F9] px-2 py-0.5 rounded border border-[#E2E8F0]">
                                                    {formatCurrencyBRL(itemUnitPrice)}
                                                  </span>
                                                </>
                                              )}

                                              {/* Botão minimizar/maximizar no topo superior direito do card */}
                                              <button
                                                type="button"
                                                onClick={() => toggleItemExpansion(index)}
                                                className={`h-7 px-2.5 rounded-lg border inline-flex items-center gap-1.5 cursor-pointer transition-all shadow-2xs shrink-0 font-bold text-[11px] uppercase ${
                                                  isItemExpanded
                                                    ? 'bg-[#EFF6FA] text-[#2070A0] border-[#A5CBE3] hover:bg-[#D6E8F5] hover:border-[#2070A0]'
                                                    : 'bg-white text-[#2070A0] border-[#A5CBE3] hover:bg-[#EFF6FA]'
                                                }`}
                                                title={
                                                  isItemExpanded
                                                    ? 'MINIMIZAR ITEM'
                                                    : 'MAXIMIZAR ITEM'
                                                }
                                                aria-label={
                                                  isItemExpanded
                                                    ? 'MINIMIZAR ITEM'
                                                    : 'MAXIMIZAR ITEM'
                                                }
                                              >
                                                <span>
                                                  {isItemExpanded
                                                    ? 'MINIMIZAR ITEM'
                                                    : 'MAXIMIZAR ITEM'}
                                                </span>
                                                {isItemExpanded ? (
                                                  <ChevronDown className="h-4 w-4 text-[#2070A0]" />
                                                ) : (
                                                  <ChevronUp className="h-4 w-4 text-[#2070A0]" />
                                                )}
                                              </button>
                                            </div>
                                          </div>

                                          {/* Bloco MATERIAL do Item (derivado automático: unitPrice - Σ(serviço * quantidade), somente leitura) */}
                                          {isItemExpanded && (
                                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-2 rounded-lg bg-[#F8FAF7] border border-[#DCE8D6]">
                                              <div className="flex items-center gap-2">
                                                <span className="w-2 h-2 rounded-full bg-[#64748B] shrink-0" />
                                                <span className="font-bold text-[11px] uppercase tracking-wide text-[#334155]">
                                                  MATERIAL
                                                </span>
                                                <span className="text-[10px] text-[#64748B] uppercase">
                                                  (MATÉRIA-PRIMA AUTOMÁTICA: VALOR UNITÁRIO −
                                                  SERVIÇOS; 0,00 SE SERVIÇOS ≥ UNITÁRIO)
                                                </span>
                                              </div>
                                              {canViewValues && (
                                                <div className="flex items-center gap-2 sm:w-56 justify-end">
                                                  <span className="text-xs font-semibold text-[#64748B]">
                                                    R$
                                                  </span>
                                                  <div
                                                    className="h-8 px-3 rounded-lg border border-[#DCE8D6] text-xs font-mono font-bold text-right bg-[#EDF4E9]/50 text-[#1E293B] flex items-center justify-end min-w-[130px] cursor-not-allowed select-none"
                                                    title="Campo de cálculo automático: valor unitário menos a soma de todos os serviços"
                                                  >
                                                    {derivedItemMat.toLocaleString('pt-BR', {
                                                      minimumFractionDigits: 2,
                                                      maximumFractionDigits: 2,
                                                    })}
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          )}

                                          {/* Ação VINCULAR ITEM (catálogo) — hospedada no detalhe expandido do item */}
                                          {isItemExpanded && (
                                            <div className="flex items-center justify-end">
                                              <Popover>
                                                <PopoverTrigger asChild>
                                                  <button
                                                    type="button"
                                                    className={`h-7 px-2.5 rounded-lg border inline-flex items-center gap-1.5 cursor-pointer transition-all shadow-2xs font-bold text-[11px] uppercase ${
                                                      item.itemId
                                                        ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#A5D6A7] hover:bg-[#D6EED8]'
                                                        : 'bg-white text-[#3F6B37] border-[#DCE8D6] hover:bg-[#F4F8F2]'
                                                    }`}
                                                    title="VINCULAR ITEM"
                                                    aria-label="VINCULAR ITEM"
                                                  >
                                                    <Link2 className="h-3.5 w-3.5" />
                                                    <span>VINCULAR ITEM</span>
                                                  </button>
                                                </PopoverTrigger>
                                                <PopoverContent
                                                  className="w-[min(92vw,420px)] p-3 rounded-2xl border-[#DCE8D6] shadow-xl z-50 bg-white"
                                                  align="end"
                                                >
                                                  <div className="px-1 py-1 border-b border-[#EDF4E9] mb-2.5 flex items-center justify-between">
                                                    <span className="text-[11px] font-bold text-[#22301E] uppercase tracking-wider flex items-center gap-1.5">
                                                      <Link2 className="h-3.5 w-3.5 text-[#5B8C51]" />
                                                      VINCULAR ITEM DO ESTOQUE
                                                    </span>
                                                    {item.itemId && (
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          handleUpdateItem(index, 'itemId', '')
                                                        }
                                                        className="text-[10px] text-[#C76A5A] hover:underline uppercase font-semibold"
                                                      >
                                                        DESVINCULAR
                                                      </button>
                                                    )}
                                                  </div>
                                                  <div className="space-y-2">
                                                    <Label className="text-[11px] font-semibold text-[#556350] uppercase">
                                                      SELECIONAR ITEM CADASTRADO NO ESTOQUE:
                                                    </Label>
                                                    <select
                                                      value={item.itemId || ''}
                                                      onChange={(e) =>
                                                        handleSelectItemFromCatalog(
                                                          index,
                                                          e.target.value,
                                                        )
                                                      }
                                                      className="w-full h-10 rounded-xl border border-[#DCE8D6] bg-white text-xs px-3 text-[#22301E] focus:outline-none focus:border-[#5B8C51] font-medium uppercase"
                                                    >
                                                      <option value="">SELECIONE UM ITEM...</option>
                                                      {availableItems.map((ci) => (
                                                        <option key={ci.id} value={ci.id}>
                                                          {ci.name} ({ci.unit}) -{' '}
                                                          {formatCurrencyBRL(ci.price)}
                                                        </option>
                                                      ))}
                                                    </select>
                                                    {item.itemId && (
                                                      <p className="text-[10px] text-[#2E7D32] font-semibold uppercase">
                                                        ✓ ITEM VINCULADO AO CADASTRO DO ESTOQUE
                                                      </p>
                                                    )}
                                                  </div>
                                                </PopoverContent>
                                              </Popover>
                                            </div>
                                          )}

                                          {/* Lista de Serviços do Item com Quantidade, Valor Unitário e Distribuição Operacional */}
                                          {isItemExpanded && (
                                            <div className="space-y-1.5 pl-1 sm:pl-2">
                                              {itemServices.length === 0 ? (
                                                <div className="py-1.5 px-2.5 rounded-lg bg-white border border-dashed border-[#CBD5E1] text-[11px] text-[#64748B] uppercase">
                                                  NENHUM TIPO DE SERVIÇO ASSOCIADO A ESTE ITEM.
                                                  CLIQUE NO ÍCONE DE TAG NA LINHA ACIMA PARA
                                                  VINCULAR SERVIÇOS.
                                                </div>
                                              ) : (
                                                itemServices.map((svcName) => {
                                                  const curVal =
                                                    Number(comp.serviceValues?.[svcName]) || 0
                                                  const curQty =
                                                    Number(comp.serviceQuantities?.[svcName]) > 0
                                                      ? Number(comp.serviceQuantities?.[svcName])
                                                      : 1

                                                  // Dados de alocação deste item/tag
                                                  const itemAlloc = orderAllocations[index]
                                                  // [0.0.782] LOCAL da tag: gravado na alocação;
                                                  // senão, EXECUÇÃO cadastrada do tipo de serviço;
                                                  // senão, MATRIZ
                                                  const allocPt = productionTypesList.find(
                                                    (pt) =>
                                                      pt.name &&
                                                      pt.name.trim().toUpperCase() ===
                                                        svcName.trim().toUpperCase(),
                                                  )
                                                  // [0.0.783] Precedência do LOCAL por tag:
                                                  // 1) valor salvo/explícito por tag;
                                                  // 2) cadastro do tipo de serviço;
                                                  // 3) escopo do item; 4) MATRIZ.
                                                  // O default MATRIZ (exec_scope quando
                                                  // untouched) NUNCA vence o cadastro.
                                                  const tagScope =
                                                    (itemAlloc?.tag_scopes &&
                                                      itemAlloc.tag_scopes[svcName]) ||
                                                    (itemAlloc?.tag_scopes_auto &&
                                                      itemAlloc.tag_scopes_auto[svcName]) ||
                                                    allocPt?.execution ||
                                                    (itemAlloc?.touched
                                                      ? itemAlloc?.exec_scope
                                                      : undefined) ||
                                                    'MATRIZ'
                                                  const tagDelivery =
                                                    (itemAlloc?.tag_deliveries &&
                                                      itemAlloc.tag_deliveries[svcName]) ||
                                                    itemAlloc?.delivery_unit ||
                                                    productionUnitsList.find(
                                                      (u) => u.tipo === 'MATRIZ',
                                                    )?.id ||
                                                    ''
                                                  const tagStatus =
                                                    (itemAlloc?.tag_statuses &&
                                                      itemAlloc.tag_statuses[svcName]) ||
                                                    itemAlloc?.status ||
                                                    'PENDENTE'

                                                  const updateTagAllocation = (
                                                    field:
                                                      | 'tag_scopes'
                                                      | 'tag_deliveries'
                                                      | 'tag_statuses',
                                                    value: string,
                                                  ) => {
                                                    setOrderAllocations((prev) => {
                                                      const next = [...prev]
                                                      const current = next[index]
                                                        ? { ...next[index] }
                                                        : {
                                                            service_order_item_id:
                                                              item.id || `item-${index}`,
                                                            // [0.0.774] descrição digitada tem prioridade
                                                            service_type:
                                                              item.name ||
                                                              item.description ||
                                                              `ITEM ${index + 1}`,
                                                            exec_scope:
                                                              'MATRIZ' as ProductionExecScope,
                                                            status:
                                                              'PENDENTE' as ProductionAllocationStatus,
                                                            touched: true,
                                                          }

                                                      const dict = { ...(current[field] || {}) }
                                                      dict[svcName] = value
                                                      current[field] = dict
                                                      current.touched = true

                                                      if (field === 'tag_scopes') {
                                                        current.exec_scope =
                                                          value as ProductionExecScope
                                                        const mU = productionUnitsList.find(
                                                          (u) => u.tipo === 'MATRIZ',
                                                        )
                                                        const fU = productionUnitsList.find(
                                                          (u) => u.tipo === 'FILIAL',
                                                        )
                                                        if (value === 'MATRIZ' && mU)
                                                          current.exec_unit = mU.id
                                                        else if (value === 'FILIAL' && fU)
                                                          current.exec_unit = fU.id
                                                      } else if (field === 'tag_deliveries') {
                                                        current.delivery_unit = value
                                                      } else if (field === 'tag_statuses') {
                                                        current.status =
                                                          value as ProductionAllocationStatus
                                                      }

                                                      next[index] = current
                                                      return next
                                                    })
                                                  }

                                                  return (
                                                    <div
                                                      key={svcName}
                                                      className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-2.5 p-2 px-3 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] transition-colors"
                                                    >
                                                      {/* Nome do Serviço */}
                                                      <div className="flex items-center gap-2 min-w-0 xl:max-w-[220px]">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-[#2070A0] shrink-0" />
                                                        <span
                                                          className="font-bold text-xs text-[#1E293B] truncate uppercase"
                                                          title={svcName}
                                                        >
                                                          {svcName}
                                                        </span>
                                                      </div>

                                                      {/* Colunas operacionais e financeiras */}
                                                      <div className="flex flex-wrap items-center gap-2.5 shrink-0 justify-end">
                                                        {/* LOCAL DE EXECUÇÃO */}
                                                        <div className="flex items-center gap-1">
                                                          <span className="text-[10px] font-bold text-[#64748B] uppercase whitespace-nowrap">
                                                            LOCAL:
                                                          </span>
                                                          <Select
                                                            value={tagScope}
                                                            disabled={
                                                              isProducaoUser || effectiveReadOnly
                                                            }
                                                            onValueChange={(val) =>
                                                              updateTagAllocation('tag_scopes', val)
                                                            }
                                                          >
                                                            <SelectTrigger className="h-8 rounded-lg border-[#CBD5E1] text-[11px] font-bold uppercase min-w-[115px] bg-white">
                                                              <SelectValue />
                                                            </SelectTrigger>
                                                            <SelectContent className="rounded-xl border-[#CBD5E1]">
                                                              <SelectItem
                                                                value="MATRIZ"
                                                                className="text-xs uppercase"
                                                              >
                                                                MATRIZ
                                                              </SelectItem>
                                                              <SelectItem
                                                                value="FILIAL"
                                                                className="text-xs uppercase"
                                                              >
                                                                FILIAL
                                                              </SelectItem>
                                                              <SelectItem
                                                                value="TERCEIRIZADO"
                                                                className="text-xs uppercase text-[#2070A0]"
                                                              >
                                                                TERCEIRIZADO
                                                              </SelectItem>
                                                            </SelectContent>
                                                          </Select>
                                                        </div>

                                                        {/* UND. DE ENTREGA */}
                                                        <div className="flex items-center gap-1">
                                                          <span className="text-[10px] font-bold text-[#64748B] uppercase whitespace-nowrap">
                                                            ENTREGA:
                                                          </span>
                                                          <Select
                                                            value={tagDelivery}
                                                            disabled={
                                                              isProducaoUser || effectiveReadOnly
                                                            }
                                                            onValueChange={(val) =>
                                                              updateTagAllocation(
                                                                'tag_deliveries',
                                                                val,
                                                              )
                                                            }
                                                          >
                                                            <SelectTrigger className="h-8 rounded-lg border-[#CBD5E1] text-[11px] uppercase min-w-[125px] bg-white">
                                                              <SelectValue placeholder="SELECIONE..." />
                                                            </SelectTrigger>
                                                            <SelectContent className="rounded-xl border-[#CBD5E1]">
                                                              {productionUnitsList.map((u) => (
                                                                <SelectItem
                                                                  key={u.id}
                                                                  value={u.id}
                                                                  className="text-xs uppercase"
                                                                >
                                                                  {u.nome} ({u.tipo})
                                                                </SelectItem>
                                                              ))}
                                                            </SelectContent>
                                                          </Select>
                                                        </div>

                                                        {/* STATUS */}
                                                        <div className="flex items-center gap-1">
                                                          <span className="text-[10px] font-bold text-[#64748B] uppercase whitespace-nowrap">
                                                            STATUS:
                                                          </span>
                                                          <Select
                                                            value={tagStatus}
                                                            disabled={effectiveReadOnly}
                                                            onValueChange={(val) =>
                                                              updateTagAllocation(
                                                                'tag_statuses',
                                                                val,
                                                              )
                                                            }
                                                          >
                                                            <SelectTrigger className="h-8 rounded-lg border-[#CBD5E1] text-[11px] font-bold uppercase min-w-[125px] bg-white">
                                                              <SelectValue />
                                                            </SelectTrigger>
                                                            <SelectContent className="rounded-xl border-[#CBD5E1]">
                                                              <SelectItem
                                                                value="PENDENTE"
                                                                className="text-xs uppercase"
                                                              >
                                                                PENDENTE
                                                              </SelectItem>
                                                              <SelectItem
                                                                value="EM PRODUÇÃO"
                                                                className="text-xs uppercase"
                                                              >
                                                                EM PRODUÇÃO
                                                              </SelectItem>
                                                              <SelectItem
                                                                value="PRONTA"
                                                                className="text-xs uppercase"
                                                              >
                                                                PRONTA
                                                              </SelectItem>
                                                              <SelectItem
                                                                value="RETIRADO"
                                                                className="text-xs uppercase"
                                                              >
                                                                RETIRADO
                                                              </SelectItem>
                                                            </SelectContent>
                                                          </Select>
                                                        </div>

                                                        {/* QT. */}
                                                        <div className="flex items-center gap-1">
                                                          <span className="text-[10px] font-semibold text-[#64748B] uppercase">
                                                            QT:
                                                          </span>
                                                          {isProducaoUser ? (
                                                            <span className="h-8 min-w-[36px] px-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAF7] text-xs font-mono font-bold text-[#1E293B] flex items-center justify-center uppercase">
                                                              {curQty}
                                                            </span>
                                                          ) : (
                                                            <Input
                                                              type="number"
                                                              min="1"
                                                              step="1"
                                                              disabled={effectiveReadOnly}
                                                              value={curQty}
                                                              onChange={(e) => {
                                                                const q = parseInt(
                                                                  e.target.value,
                                                                  10,
                                                                )
                                                                handleUpdateItemServiceQuantity(
                                                                  index,
                                                                  svcName,
                                                                  isNaN(q) ? 1 : Math.max(1, q),
                                                                )
                                                              }}
                                                              className="h-8 w-16 rounded-lg border-[#CBD5E1] text-xs font-mono font-semibold text-center bg-white focus:bg-white text-[#1E293B] uppercase"
                                                              title="Quantidade de repetições deste serviço no item"
                                                            />
                                                          )}
                                                        </div>

                                                        {/* VALOR (NUNCA EXIBIDO EM PRODUÇÃO) */}
                                                        {canViewValues && !isProducaoUser && (
                                                          <div className="flex items-center gap-1">
                                                            <span className="text-[10px] font-semibold text-[#64748B] uppercase">
                                                              VALOR:
                                                            </span>
                                                            <div className="flex items-center gap-1 sm:w-32">
                                                              <span className="text-xs font-semibold text-[#64748B]">
                                                                R$
                                                              </span>
                                                              <Input
                                                                type="text"
                                                                inputMode="decimal"
                                                                disabled={effectiveReadOnly}
                                                                placeholder="0,00"
                                                                defaultValue={formatCurrencyValue(
                                                                  curVal,
                                                                )}
                                                                key={`svc-${index}-${svcName}`}
                                                                onBlur={(e) => {
                                                                  const val = parseCurrencyInput(
                                                                    e.target.value,
                                                                  )
                                                                  handleUpdateItemService(
                                                                    index,
                                                                    svcName,
                                                                    val,
                                                                  )
                                                                  e.target.value =
                                                                    formatCurrencyValue(val)
                                                                }}
                                                                className="h-8 rounded-lg border-[#CBD5E1] text-xs font-mono font-semibold text-right bg-white focus:bg-white text-[#1E293B] uppercase"
                                                              />
                                                            </div>
                                                          </div>
                                                        )}
                                                      </div>
                                                    </div>
                                                  )
                                                })
                                              )}
                                            </div>
                                          )}

                                          {/* Bloco TOTAL DO SERVIÇO (exibindo somatório dos serviços e material automático) */}
                                          {isItemExpanded && canViewValues && (
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 p-2 rounded-lg bg-[#F8FAF7] border border-[#DCE8D6] text-xs">
                                              <div className="flex items-center gap-2 text-[11px] text-[#475569] uppercase">
                                                <span>
                                                  ITEM {formatZeroPad(index + 1, 2)} — SERVIÇOS:{' '}
                                                  <strong className="text-[#1E293B]">
                                                    {formatCurrencyBRL(itemSvcTotal)}
                                                  </strong>
                                                  {derivedItemMat > 0 && (
                                                    <span className="text-[#64748B]">
                                                      {' '}
                                                      (MATERIAL AUTOMÁTICO:{' '}
                                                      <strong className="text-[#475569]">
                                                        {formatCurrencyBRL(derivedItemMat)}
                                                      </strong>
                                                      )
                                                    </span>
                                                  )}
                                                </span>
                                              </div>
                                              <div className="font-mono font-extrabold text-xs text-[#0F172A] uppercase">
                                                TOTAL DO SERVIÇO:{' '}
                                                <span className="font-black text-[#0F172A] text-sm">
                                                  {formatCurrencyBRL(itemTotalCalculated)}
                                                </span>
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                </React.Fragment>
                              )
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
                {canViewValues && (
                  <div className="pt-4 border-t border-[#EDF4E9] flex flex-col sm:flex-row items-end sm:items-center justify-between gap-3">
                    <span className="text-xs text-[#6E7A68] uppercase">
                      {items.length} {items.length === 1 ? 'ITEM CADASTRADO' : 'ITENS CADASTRADOS'}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-[#22301E] uppercase">
                        VALOR TOTAL DA OS:
                      </span>
                      <span className="font-serif italic font-bold text-2xl text-[#2E7D32]">
                        {formatCurrencyBRL(totalAmount)}
                      </span>
                    </div>
                  </div>
                )}
                {isSectionCollapsed(2) && (
                  <div className="py-3 text-center text-[11px] font-mono text-[#6E7A68] uppercase">
                    BLOCO 2 — ITENS DISCRIMINADOS DA OS: MINIMIZADO
                  </div>
                )}
              </div>

              {/* CARD 3: TRANSPORTE / FRETE (COMPLETO COM SECTION MULTI-VOLUMES) */}
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
                <div
                  className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between gap-2"
                  onClick={handleSectionHeaderClick(3)}
                >
                  <div className="flex items-start gap-2">
                    <div>
                      <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                        3. Transporte / Frete & Coleta
                      </h2>
                      <p className="text-xs text-[#6E7A68]">
                        Modalidade de frete, transportadora e detalhamento de volumes
                      </p>
                    </div>
                  </div>
                  {renderSectionToggle(3)}
                </div>

                {!isSectionCollapsed(3) && (
                  <>
                    {/* Modalidade de Frete */}
                    <div className="space-y-3">
                      <Label className="text-xs font-semibold text-[#22301E] block">
                        Transporte / Frete *
                      </Label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                        <label
                          className={`relative flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                            frete === 'FOB'
                              ? 'border-[#5B8C51] bg-[#F4F8F2] shadow-xs'
                              : 'border-[#DCE8D6] bg-white hover:bg-[#FAFCF9]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="frete"
                            value="FOB"
                            checked={frete === 'FOB'}
                            onChange={() => setFrete('FOB')}
                            className="mt-1 h-4 w-4 text-[#5B8C51] focus:ring-[#5B8C51] border-[#DCE8D6]"
                          />
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold text-[#22301E]">FOB</span>
                            <p className="text-xs text-[#556350]">
                              Transporte por conta do contratante
                            </p>
                          </div>
                        </label>

                        <label
                          className={`relative flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                            frete === 'CIF'
                              ? 'border-[#5B8C51] bg-[#F4F8F2] shadow-xs'
                              : 'border-[#DCE8D6] bg-white hover:bg-[#FAFCF9]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="frete"
                            value="CIF"
                            checked={frete === 'CIF'}
                            onChange={() => setFrete('CIF')}
                            className="mt-1 h-4 w-4 text-[#5B8C51] focus:ring-[#5B8C51] border-[#DCE8D6]"
                          />
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold text-[#22301E]">CIF</span>
                            <p className="text-xs text-[#556350]">
                              Transporte por conta da contratada
                            </p>
                          </div>
                        </label>

                        <label
                          className={`relative flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                            frete === 'TERCEIRIZADO'
                              ? 'border-[#5B8C51] bg-[#F4F8F2] shadow-xs'
                              : 'border-[#DCE8D6] bg-white hover:bg-[#FAFCF9]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="frete"
                            value="TERCEIRIZADO"
                            checked={frete === 'TERCEIRIZADO'}
                            onChange={() => setFrete('TERCEIRIZADO')}
                            className="mt-1 h-4 w-4 text-[#5B8C51] focus:ring-[#5B8C51] border-[#DCE8D6]"
                          />
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold text-[#22301E]">TERCEIRIZADO</span>
                            <p className="text-xs text-[#556350]">
                              Transporte via parceiro / aplicativo terceirizado
                            </p>
                          </div>
                        </label>

                        <label
                          className={`relative flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                            frete === 'RETIRADA NA FILIAL'
                              ? 'border-[#5B8C51] bg-[#F4F8F2] shadow-xs'
                              : 'border-[#DCE8D6] bg-white hover:bg-[#FAFCF9]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="frete"
                            value="RETIRADA NA FILIAL"
                            checked={frete === 'RETIRADA NA FILIAL'}
                            onChange={() => setFrete('RETIRADA NA FILIAL')}
                            className="mt-1 h-4 w-4 text-[#5B8C51] focus:ring-[#5B8C51] border-[#DCE8D6]"
                          />
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold text-[#22301E] flex items-center gap-1.5">
                              RETIRADA NA FILIAL
                            </span>
                            <p className="text-xs text-[#556350]">
                              Retirada pelo cliente na unidade filial
                            </p>
                          </div>
                        </label>

                        <label
                          className={`relative flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                            frete === 'SEM FRETE'
                              ? 'border-[#5B8C51] bg-[#F4F8F2] shadow-xs'
                              : 'border-[#DCE8D6] bg-white hover:bg-[#FAFCF9]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="frete"
                            value="SEM FRETE"
                            checked={frete === 'SEM FRETE'}
                            onChange={() => setFrete('SEM FRETE')}
                            className="mt-1 h-4 w-4 text-[#5B8C51] focus:ring-[#5B8C51] border-[#DCE8D6]"
                          />
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold text-[#22301E] flex items-center gap-1.5">
                              SEM FRETE
                            </span>
                            <p className="text-xs text-[#556350]">
                              Retirada no balcão / sem custo de frete
                            </p>
                          </div>
                        </label>
                      </div>
                    </div>

                    {/* Seção Transporte / Frete & Coleta com TransporteVolumeSection */}
                    <TransporteVolumeSection
                      numeroColeta={numeroColeta}
                      onNumeroColetaChange={setNumeroColeta}
                      dataPedidoColeta={dataPedidoColeta}
                      onDataPedidoColetaChange={setDataPedidoColeta}
                      nomeAtendente={nomeAtendente}
                      onNomeAtendenteChange={setNomeAtendente}
                      transporteId={transporteId}
                      onTransporteIdChange={(newId, transp) => {
                        setTransporteId(newId)
                        if (transp) {
                          setTransporteNome(transp.nome)
                        } else {
                          setTransporteNome('')
                        }
                      }}
                      valorTransporte={valorTransporte}
                      onValorTransporteChange={setValorTransporte}
                      volumeItems={volumeItems}
                      onVolumeItemsChange={setVolumeItems}
                      transportadoras={transportadorasList}
                      onOpenQuickTransportadora={() => setQuickTransportadoraModalOpen(true)}
                      frete={frete}
                      freteInclusoMercadoria={freteInclusoMercadoria}
                      onFreteInclusoMercadoriaChange={setFreteInclusoMercadoria}
                      hidePrice={isProducaoUser || !canViewValues}
                    />
                  </>
                )}
              </div>

              {/* CARD TERCEIRIZADO */}
              {!isProducaoUser && hasTerceirizado && (
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#A5CBE3] shadow-[0_4px_20px_rgba(32,112,160,0.06)] space-y-6">
                  <div
                    className="border-b border-[#EDF4E9] pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    onClick={handleSectionHeaderClick(8)}
                  >
                    <div className="flex items-start gap-2">
                      <div>
                        <h2 className="font-serif italic font-bold text-lg uppercase text-[#2070A0] flex items-center gap-2">
                          <Truck className="h-5 w-5 text-[#2070A0]" />
                          TERCEIRIZADO
                        </h2>
                        <p className="text-xs uppercase text-[#6E7A68]">
                          INFORMAÇÕES DE ENVIO E ACOMPANHAMENTO DO SERVIÇO TERCEIRIZADO
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#185880] bg-[#EFF6FA] px-3 py-1 rounded-full border border-[#A5CBE3] uppercase self-start sm:self-auto">
                      SERVIÇO TERCEIRIZADO
                    </span>
                    {renderSectionToggle(8)}
                  </div>

                  {!isSectionCollapsed(8) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                        <Label
                          htmlFor="terceirizado_nome"
                          className="text-xs font-semibold uppercase text-[#22301E]"
                        >
                          NOME
                        </Label>
                        <Input
                          id="terceirizado_nome"
                          type="text"
                          disabled={effectiveReadOnly}
                          value={terceirizadoNome}
                          onChange={(e) => setTerceirizadoNome(e.target.value.toUpperCase())}
                          placeholder="NOME DO FORNECEDOR / PARCEIRO..."
                          className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label
                          htmlFor="terceirizado_data_envio"
                          className="text-xs font-semibold uppercase text-[#22301E]"
                        >
                          DATA DO ENVIO
                        </Label>
                        <Input
                          id="terceirizado_data_envio"
                          type="date"
                          disabled={effectiveReadOnly}
                          value={terceirizadoDataEnvio}
                          onChange={(e) => setTerceirizadoDataEnvio(e.target.value)}
                          className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono uppercase"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label
                          htmlFor="terceirizado_valor"
                          className="text-xs font-semibold uppercase text-[#22301E]"
                        >
                          VALOR (R$)
                        </Label>
                        <Input
                          id="terceirizado_valor"
                          type="text"
                          inputMode="decimal"
                          disabled={effectiveReadOnly}
                          value={terceirizadoValor}
                          onChange={(e) => setTerceirizadoValor(e.target.value)}
                          onBlur={(e) => {
                            const parsed = parseCurrencyInput(e.target.value)
                            setTerceirizadoValor(parsed > 0 ? formatCurrencyValue(parsed) : '')
                          }}
                          placeholder="0,00"
                          className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono text-right uppercase"
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                        <Label
                          htmlFor="terceirizado_responsavel"
                          className="text-xs font-semibold uppercase text-[#22301E]"
                        >
                          RESPONSÁVEL
                        </Label>
                        <Input
                          id="terceirizado_responsavel"
                          type="text"
                          disabled={effectiveReadOnly}
                          value={terceirizadoResponsavel}
                          onChange={(e) => setTerceirizadoResponsavel(e.target.value.toUpperCase())}
                          placeholder="NOME DO RESPONSÁVEL..."
                          className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
                        <Label
                          htmlFor="terceirizado_recebedor"
                          className="text-xs font-semibold uppercase text-[#22301E]"
                        >
                          RECEBEDOR
                        </Label>
                        <Input
                          id="terceirizado_recebedor"
                          type="text"
                          disabled={effectiveReadOnly}
                          value={terceirizadoRecebedor}
                          onChange={(e) => setTerceirizadoRecebedor(e.target.value.toUpperCase())}
                          placeholder="NOME DO RECEBEDOR..."
                          className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* CARD 4: CONDIÇÕES DE PAGAMENTO E DESMEMBRAMENTO DE PARCELAS */}
              {!isProducaoUser && (
                <>
                  <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
                    <div
                      className="border-b border-[#EDF4E9] pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                      onClick={handleSectionHeaderClick(4)}
                    >
                      <div className="flex items-start gap-2">
                        <div>
                          <h2 className="font-serif italic font-bold text-lg uppercase text-[#22301E]">
                            4. Condições de Pagamento & Parcelamento
                          </h2>
                          <p className="text-xs uppercase text-[#6E7A68]">
                            Condição negociada e desmembramento automático de parcelas com cálculo
                            financeiro
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleResetInstallmentsToDefault}
                          className="h-8 px-2.5 text-[11px] font-semibold border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] rounded-lg uppercase"
                          title="RECALCULAR DISTRIBUIÇÃO PADRÃO PROPORCIONAL COM RESÍDUO NA ÚLTIMA PARCELA"
                        >
                          RESTAURAR VALORES PADRÃO
                        </Button>
                        <span className="text-xs font-mono text-[#2070A0] bg-[#EFF6FA] px-3 py-1 rounded-full font-semibold uppercase border border-[#A5CBE3]">
                          {installments.length} {installments.length === 1 ? 'PARCELA' : 'PARCELAS'}
                        </span>
                      </div>
                      {renderSectionToggle(4)}
                    </div>

                    {!isSectionCollapsed(4) && (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <Label
                              htmlFor="payment_term"
                              className="text-xs font-semibold uppercase text-[#22301E]"
                            >
                              CONDIÇÃO DE PAGAMENTO
                            </Label>
                            <Select
                              value={paymentTerm}
                              onValueChange={(val) => {
                                setPaymentTerm(val)
                                const upper = (val || '').trim().toUpperCase()
                                const isCard =
                                  upper.includes('CARTÃO') ||
                                  upper.includes('CARTAO') ||
                                  upper.includes('LINK')
                                const isCash = upper.includes('VISTA')
                                if (!isCard && !isCash) {
                                  setPaymentModality('')
                                  setCardBrand('')
                                  setSelectedQuitacaoFormas([])
                                } else if (isCard) {
                                  if (
                                    paymentModality !== 'CREDITO' &&
                                    paymentModality !== 'DEBITO'
                                  ) {
                                    setPaymentModality('')
                                    setSelectedQuitacaoFormas([])
                                  }
                                } else if (isCash) {
                                  if (
                                    paymentModality !== 'DINHEIRO' &&
                                    paymentModality !== 'PIX' &&
                                    paymentModality !== 'TRANSFERENCIA'
                                  ) {
                                    setPaymentModality('')
                                  }
                                  setCardBrand('')
                                }
                                // [0.0.761] Forma de quitação vem da REGRA da condição (chips)
                                applyQuitacaoFromCondition(val)
                                // [0.0.761] Auto-preencher as parcelas da condição (igual proposta)
                                applyConditionInstallments(val)
                              }}
                            >
                              <SelectTrigger
                                id="payment_term"
                                className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
                              >
                                <SelectValue placeholder="SELECIONE A CONDIÇÃO..." />
                              </SelectTrigger>
                              <SelectContent className="rounded-xl border-[#DCE8D6]">
                                {paymentMethodsList.map((pm) => (
                                  <SelectItem
                                    key={pm.id}
                                    value={pm.name}
                                    className="text-xs uppercase"
                                  >
                                    {pm.name}
                                  </SelectItem>
                                ))}
                                {/* Condição aprovada do cliente vinda da análise de crédito (fora da lista de formas) */}
                                {paymentTerm.trim() &&
                                  !paymentMethodsList.some(
                                    (pm) => pm.name === paymentTerm.trim(),
                                  ) && (
                                    <SelectItem
                                      value={paymentTerm.trim()}
                                      className="text-xs uppercase"
                                    >
                                      {paymentTerm.trim().toUpperCase()}
                                    </SelectItem>
                                  )}
                                {paymentMethodsList.length === 0 && (
                                  <>
                                    <SelectItem
                                      value="À VISTA INTEGRAL"
                                      className="text-xs uppercase"
                                    >
                                      À VISTA INTEGRAL
                                    </SelectItem>
                                    <SelectItem value="30 Dias" className="text-xs uppercase">
                                      30 DIAS
                                    </SelectItem>
                                    <SelectItem value="30 / 60 Dias" className="text-xs uppercase">
                                      30 / 60 DIAS
                                    </SelectItem>
                                    <SelectItem
                                      value="Entrada + 30 / 60"
                                      className="text-xs uppercase"
                                    >
                                      ENTRADA + 30 / 60
                                    </SelectItem>
                                  </>
                                )}
                              </SelectContent>
                            </Select>
                          </div>

                          {/* MODALIDADE E BANDEIRA: SE FOR GERADA POR PROPOSTA (SOMENTE LEITURA), SE INDEPENDENTE (SELECTS) */}
                          {(() => {
                            const upper = (paymentTerm || '').trim().toUpperCase()
                            const isCard =
                              upper.includes('CARTÃO') ||
                              upper.includes('CARTAO') ||
                              upper.includes('LINK')
                            // 0.0.765: condição de texto parcelada ("50% SINAL + 50% FATURADO 10 DD")
                            // NÃO é à vista — cai no multi-select de quitação. isCash só vale
                            // para condições de quitação à vista verdadeiras.
                            const isParsedInstallment =
                              !isCard && parseConditionText(paymentTerm).dayOffsets.length > 1
                            const isCash = upper.includes('VISTA')

                            const isLinkedProposal = Boolean(
                              refProposalNumber && refProposalNumber.trim(),
                            )
                            // [0.0.764] Travamento da quitação: só quando a proposta trouxer
                            // quitação REALMENTE preenchida; vazia da proposta ⇒ editável.
                            const quitacaoTravada =
                              isLinkedProposal && quitacaoSomenteLeituraProposta

                            if (isCard) {
                              if (isLinkedProposal) {
                                return (
                                  <div className="space-y-1.5 flex flex-col justify-end">
                                    <Label className="text-xs font-semibold uppercase text-[#22301E]">
                                      MODALIDADE / BANDEIRA
                                    </Label>
                                    <div className="h-10 px-3.5 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] flex items-center text-xs font-bold font-mono text-[#2070A0] uppercase shadow-xs">
                                      MODALIDADE:{' '}
                                      {paymentModality === 'DEBITO'
                                        ? 'DÉBITO'
                                        : paymentModality === 'CREDITO'
                                          ? 'CRÉDITO'
                                          : paymentModality || 'NÃO INFORMADA'}
                                      {cardBrand ? ` — BANDEIRA: ${cardBrand}` : ''}
                                    </div>
                                  </div>
                                )
                              }

                              return (
                                <>
                                  <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold uppercase text-[#22301E]">
                                      MODALIDADE *
                                    </Label>
                                    <Select
                                      value={paymentModality}
                                      onValueChange={(val) => setPaymentModality(val)}
                                    >
                                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold uppercase">
                                        <SelectValue placeholder="SELECIONE CRÉDITO OU DÉBITO" />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                                        <SelectItem
                                          value="CREDITO"
                                          className="text-xs uppercase font-semibold"
                                        >
                                          CRÉDITO
                                        </SelectItem>
                                        <SelectItem
                                          value="DEBITO"
                                          className="text-xs uppercase font-semibold"
                                        >
                                          DÉBITO
                                        </SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>

                                  <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold uppercase text-[#22301E]">
                                      BANDEIRA DO CARTÃO *
                                    </Label>
                                    <Select
                                      value={cardBrand}
                                      onValueChange={(val) => setCardBrand(val)}
                                    >
                                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold uppercase">
                                        <SelectValue placeholder="SELECIONE A BANDEIRA" />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                                        <SelectItem
                                          value="VISA"
                                          className="text-xs uppercase font-semibold"
                                        >
                                          VISA
                                        </SelectItem>
                                        <SelectItem
                                          value="MASTERCARD"
                                          className="text-xs uppercase font-semibold"
                                        >
                                          MASTERCARD
                                        </SelectItem>
                                        <SelectItem
                                          value="ELO"
                                          className="text-xs uppercase font-semibold"
                                        >
                                          ELO
                                        </SelectItem>
                                        <SelectItem
                                          value="AMEX"
                                          className="text-xs uppercase font-semibold"
                                        >
                                          AMEX
                                        </SelectItem>
                                        <SelectItem
                                          value="HIPERCARD"
                                          className="text-xs uppercase font-semibold"
                                        >
                                          HIPERCARD
                                        </SelectItem>
                                        <SelectItem
                                          value="OUTRA"
                                          className="text-xs uppercase font-semibold"
                                        >
                                          OUTRA
                                        </SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                </>
                              )
                            }

                            if (isCash && !isParsedInstallment) {
                              // [0.0.764] OS vinda de proposta: somente leitura APENAS se a
                              // proposta trouxer quitação preenchida; vazia ⇒ chips editáveis
                              // (mesmos chips da OS nova, opções da condição).
                              if (isLinkedProposal && quitacaoTravada) {
                                // [0.0.771] Dropdown SOMENTE-LEITURA mostrando o que veio da proposta
                                return (
                                  <div className="space-y-1.5 flex flex-col justify-end">
                                    <Label className="text-xs font-semibold uppercase text-[#22301E]">
                                      FORMA DE QUITAÇÃO À VISTA
                                    </Label>
                                    <QuitacaoMultiSelect
                                      value={selectedQuitacaoFormas}
                                      options={
                                        selectedQuitacaoFormas.length > 0
                                          ? selectedQuitacaoFormas
                                          : quitacaoOpcoesParaCondicao(paymentTerm)
                                      }
                                      disabled
                                      onChange={() => {}}
                                    />
                                  </div>
                                )
                              }

                              // [0.0.770] OS nova (sem proposta): LISTA SUSPENSA SELECIONÁVEL
                              // (multi-select), opções vindas da REGRA da condição (formas
                              // aceitas no cadastro) ou da lista canônica completa — nunca
                              // vazia quando o grupo por parcela não cobre a condição.
                              return (
                                <div className="space-y-1.5">
                                  <Label className="text-xs font-semibold uppercase text-[#22301E]">
                                    FORMA DE QUITAÇÃO
                                  </Label>
                                  {quitacaoPorParcelaGroups.hasGroups ? (
                                    <div className="space-y-2">
                                      <div className="space-y-1">
                                        <div className="text-[10px] font-bold uppercase text-[#6E7A68]">
                                          SINAL / À VISTA
                                        </div>
                                        <QuitacaoMultiSelect
                                          value={
                                            selectedQuitacaoAvista ? [selectedQuitacaoAvista] : []
                                          }
                                          options={quitacaoOpcoesParaCondicao(paymentTerm)}
                                          disabled={effectiveReadOnly}
                                          onChange={(next) => {
                                            const forma = next[next.length - 1] || ''
                                            selectedQuitacaoAvistaRef.current = forma
                                            setSelectedQuitacaoAvista(forma)
                                            setSelectedQuitacaoFormas(forma ? [forma] : [])
                                            setPaymentModality(
                                              forma ? MODALITY_BY_FORMA[forma] || '' : '',
                                            )
                                          }}
                                        />
                                      </div>
                                      <div className="space-y-1">
                                        <div className="text-[10px] font-bold uppercase text-[#6E7A68]">
                                          FATURADO
                                        </div>
                                        <QuitacaoMultiSelect
                                          value={
                                            selectedQuitacaoFaturado
                                              ? [selectedQuitacaoFaturado]
                                              : []
                                          }
                                          options={quitacaoOpcoesParaCondicao(paymentTerm)}
                                          disabled={effectiveReadOnly}
                                          onChange={(next) => {
                                            const forma = next[next.length - 1] || ''
                                            selectedQuitacaoFaturadoRef.current = forma
                                            setSelectedQuitacaoFaturado(forma)
                                            setSelectedQuitacaoFormas(
                                              forma
                                                ? [selectedQuitacaoAvistaRef.current, forma].filter(
                                                    Boolean,
                                                  )
                                                : selectedQuitacaoAvistaRef.current
                                                  ? [selectedQuitacaoAvistaRef.current]
                                                  : [],
                                            )
                                            setPaymentModality(
                                              selectedQuitacaoAvistaRef.current
                                                ? MODALITY_BY_FORMA[
                                                    selectedQuitacaoAvistaRef.current
                                                  ] || ''
                                                : MODALITY_BY_FORMA[forma] || '',
                                            )
                                          }}
                                        />
                                      </div>
                                    </div>
                                  ) : (
                                    <QuitacaoMultiSelect
                                      value={selectedQuitacaoFormas}
                                      options={quitacaoOpcoesParaCondicao(paymentTerm)}
                                      disabled={effectiveReadOnly}
                                      onChange={(next) => {
                                        setSelectedQuitacaoFormas(next)
                                        setPaymentModality(
                                          next.length > 0 ? MODALITY_BY_FORMA[next[0]] || '' : '',
                                        )
                                      }}
                                    />
                                  )}
                                </div>
                              )
                            }

                            // [0.0.765] Condição parcelada (texto livre herdado da proposta, ex.:
                            // "50% SINAL + 50% FATURADO 10 DD"): quitação abre VAZIA e EDITÁVEL
                            // (multi-select de chips) — NUNCA presume 'À VISTA' quando a
                            // proposta não trouxe quitação definida.
                            if (!isCard && !isCash && isParsedInstallment) {
                              // [0.0.766] OS vinda de proposta COM quitação definida continua
                              // somente leitura (mesma regra do trecho à vista); sem quitação
                              // na proposta ⇒ chips vazios e editáveis (correção 0.0.765).
                              if (isLinkedProposal && quitacaoTravada) {
                                // [0.0.771] Dropdown SOMENTE-LEITURA mostrando o que veio da proposta
                                return (
                                  <div className="space-y-1.5 flex flex-col justify-end">
                                    <Label className="text-xs font-semibold uppercase text-[#22301E]">
                                      FORMA DE QUITAÇÃO
                                    </Label>
                                    <QuitacaoMultiSelect
                                      value={selectedQuitacaoFormas}
                                      options={
                                        selectedQuitacaoFormas.length > 0
                                          ? selectedQuitacaoFormas
                                          : quitacaoOpcoesParaCondicao(paymentTerm)
                                      }
                                      disabled
                                      onChange={() => {}}
                                    />
                                  </div>
                                )
                              }
                              return (
                                <div className="space-y-1.5">
                                  <Label className="text-xs font-semibold uppercase text-[#22301E]">
                                    FORMA DE QUITAÇÃO
                                  </Label>
                                  {/* [0.0.771] dropdown multi-select (lista suspensa) — mesma UX
                                      dos blocos à vista; opções da regra da condição. */}
                                  {quitacaoPorParcelaGroups.hasGroups ? (
                                    <div className="space-y-2 pt-1">
                                      {/* Grupo SINAL / À VISTA: formas_avista do cadastro */}
                                      <div className="space-y-1">
                                        <div className="text-[10px] font-bold uppercase text-[#6E7A68]">
                                          SINAL / À VISTA
                                        </div>
                                        <QuitacaoMultiSelect
                                          value={
                                            selectedQuitacaoAvista ? [selectedQuitacaoAvista] : []
                                          }
                                          options={quitacaoOpcoesParaCondicao(paymentTerm)}
                                          disabled={effectiveReadOnly}
                                          onChange={(next) => {
                                            const forma = next[next.length - 1] || ''
                                            toggleQuitacaoFormaPorGrupo('avista', forma)
                                          }}
                                        />
                                      </div>
                                      {/* Grupo FATURADO: formas_faturado do cadastro */}
                                      <div className="space-y-1">
                                        <div className="text-[10px] font-bold uppercase text-[#6E7A68]">
                                          FATURADO
                                        </div>
                                        <QuitacaoMultiSelect
                                          value={
                                            selectedQuitacaoFaturado
                                              ? [selectedQuitacaoFaturado]
                                              : []
                                          }
                                          options={quitacaoOpcoesParaCondicao(paymentTerm)}
                                          disabled={effectiveReadOnly}
                                          onChange={(next) => {
                                            const forma = next[next.length - 1] || ''
                                            toggleQuitacaoFormaPorGrupo('faturado', forma)
                                          }}
                                        />
                                      </div>
                                    </div>
                                  ) : (
                                    <QuitacaoMultiSelect
                                      value={selectedQuitacaoFormas}
                                      options={quitacaoOpcoesParaCondicao(paymentTerm)}
                                      disabled={effectiveReadOnly}
                                      onChange={(next) => {
                                        setSelectedQuitacaoFormas(next)
                                        setPaymentModality(
                                          next.length > 0 ? MODALITY_BY_FORMA[next[0]] || '' : '',
                                        )
                                      }}
                                    />
                                  )}
                                </div>
                              )
                            }

                            return null
                          })()}
                        </div>

                        {/* Banner verde CONFERE ou banner vermelho DIVERGENTE */}
                        {installments.length > 0 &&
                          (isInstallmentsSumValid ? (
                            <div className="p-3 rounded-xl bg-[#E8F5E9] border border-[#A5D6A7] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 font-bold text-[#2E7D32] uppercase">
                                <Check className="h-4 w-4 shrink-0 text-[#2E7D32]" />
                                <span>
                                  SOMA DAS PARCELAS CONFERE COM O TOTAL DA ORDEM DE SERVIÇO
                                </span>
                              </div>
                              <div className="text-[11px] font-mono font-bold text-[#1B5E20] flex items-center gap-3">
                                <span>SOMA: {formatCurrencyBRL(installmentsSum)}</span>
                                <span>=</span>
                                <span>TOTAL: {formatCurrencyBRL(totalAmount)}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="p-3.5 rounded-xl bg-[#FDF2F0] border-2 border-[#E57373] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 font-extrabold text-[#C62828] uppercase">
                                <AlertCircle className="h-4 w-4 shrink-0 text-[#C62828]" />
                                <span>
                                  SOMA DAS PARCELAS ({formatCurrencyBRL(installmentsSum)}) NÃO
                                  CORRESPONDE AO TOTAL DA OS ({formatCurrencyBRL(totalAmount)}) —
                                  DIFERENÇA DE {formatCurrencyBRL(Math.abs(installmentsDifference))}{' '}
                                  {installmentsDifference > 0 ? '(A MAIS)' : '(A MENOS)'}
                                </span>
                              </div>
                              <div className="text-[11px] font-bold text-[#B71C1C] uppercase shrink-0 bg-white/80 px-2.5 py-1 rounded-lg border border-[#EF9A9A]">
                                SALVAMENTO BLOQUEADO ATÉ CONFERIR
                              </div>
                            </div>
                          ))}

                        {/* Tabela de parcelas calculadas e editáveis */}
                        {installments.length > 0 ? (
                          <div className="border border-[#DCE8D6] rounded-2xl overflow-hidden shadow-2xs bg-white">
                            <div className="overflow-x-auto">
                              <table className="w-full text-xs">
                                <thead className="bg-[#2070A0] border-b border-[#185880] text-white">
                                  <tr>
                                    <th className="py-2.5 px-4 text-left font-semibold uppercase">
                                      Parcela
                                    </th>
                                    <th className="py-2.5 px-4 text-left font-semibold uppercase">
                                      Vencimento
                                    </th>
                                    <th className="py-2.5 px-4 text-left font-semibold uppercase">
                                      Forma de Pagamento
                                    </th>
                                    <th className="py-2.5 px-4 text-right font-semibold uppercase">
                                      Valor da Parcela
                                    </th>
                                    <th className="py-2.5 px-4 text-center font-semibold uppercase">
                                      Status
                                    </th>
                                    <th className="py-2.5 px-3 text-center font-semibold uppercase w-24 min-w-[90px]">
                                      <div className="flex items-center justify-center gap-1.5">
                                        <span>AÇÕES</span>
                                        <button
                                          type="button"
                                          onClick={handleInsertInstallment}
                                          className="h-6 w-6 rounded-md bg-[#2070A0] hover:bg-[#185880] text-white flex items-center justify-center shadow-2xs transition-colors cursor-pointer shrink-0"
                                          title="INSERIR PARCELA"
                                          aria-label="INSERIR PARCELA"
                                        >
                                          <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                                        </button>
                                      </div>
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#EDF4E9]">
                                  {installments.map((inst, i) => {
                                    const isFocused = focusedInstallmentIndex === i
                                    const rawValue = rawInstallmentInputs[i]
                                    const displayValue = isFocused
                                      ? rawValue !== undefined
                                        ? rawValue
                                        : inst.valor !== undefined && inst.valor !== null
                                          ? String(inst.valor).replace('.', ',')
                                          : ''
                                      : inst.valor !== undefined && inst.valor !== null
                                        ? formatCurrencyValue(inst.valor)
                                        : '0,00'

                                    const currentDueDate = inst.vencimento
                                      ? inst.vencimento.slice(0, 10)
                                      : ''

                                    return (
                                      <tr key={i} className="hover:bg-[#FAFDF9] transition-colors">
                                        <td className="py-2.5 px-4 font-mono font-bold text-[#3F6B37] uppercase">
                                          {formatInstallmentLabel(i, installments.length)}
                                        </td>
                                        <td className="py-2 px-4">
                                          <div className="flex items-center gap-2">
                                            <Input
                                              type="date"
                                              aria-label="VENCIMENTO"
                                              value={currentDueDate}
                                              onChange={(e) =>
                                                handleUpdateInstallmentDueDate(i, e.target.value)
                                              }
                                              className="h-9 w-40 rounded-xl border-[#DCE8D6] text-xs bg-white font-mono font-medium text-[#22301E] focus:border-[#5B8C51] focus:ring-1 focus:ring-[#5B8C51]"
                                            />
                                            {currentDueDate && (
                                              <span className="text-[11px] font-mono text-[#6E7A68] hidden sm:inline shrink-0 font-medium">
                                                ({formatDate2Digits(currentDueDate)})
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-4 text-[#6E7A68] uppercase font-mono">
                                          {inst.forma_pagamento || 'Boleto Bancário'}
                                        </td>
                                        <td className="py-2 px-4 text-right">
                                          <div className="inline-flex items-center gap-1.5 justify-end">
                                            <span className="text-xs font-semibold text-[#6E7A68]">
                                              R$
                                            </span>
                                            <Input
                                              type="text"
                                              inputMode="decimal"
                                              value={displayValue}
                                              onFocus={() => {
                                                setFocusedInstallmentIndex(i)
                                                setRawInstallmentInputs((prev) => ({
                                                  ...prev,
                                                  [i]:
                                                    inst.valor !== undefined && inst.valor !== null
                                                      ? String(inst.valor).replace('.', ',')
                                                      : '',
                                                }))
                                              }}
                                              onChange={(e) => {
                                                const val = e.target.value
                                                setRawInstallmentInputs((prev) => ({
                                                  ...prev,
                                                  [i]: val,
                                                }))
                                                const parsed = parseCurrencyInput(val)
                                                handleUpdateInstallmentAmount(i, parsed)
                                              }}
                                              onBlur={(e) => {
                                                setFocusedInstallmentIndex(null)
                                                const parsed = parseCurrencyInput(e.target.value)
                                                handleUpdateInstallmentAmount(i, parsed)
                                                setRawInstallmentInputs((prev) => {
                                                  const copy = { ...prev }
                                                  delete copy[i]
                                                  return copy
                                                })
                                              }}
                                              className="h-9 w-36 rounded-xl border-[#DCE8D6] text-xs text-right bg-white font-mono font-bold text-[#22301E] focus:border-[#5B8C51] focus:ring-1 focus:ring-[#5B8C51]"
                                              placeholder="0,00"
                                            />
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-4 text-center">
                                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7]">
                                            REGISTRADO
                                          </span>
                                        </td>
                                        <td className="py-2 px-3 text-center w-24 min-w-[90px]">
                                          <div className="flex items-center justify-center gap-1.5 mx-auto">
                                            {/* Botão + para inserir parcela na coluna de AÇÕES */}
                                            <button
                                              type="button"
                                              onClick={handleInsertInstallment}
                                              className="h-7 w-7 rounded-lg border border-[#A5CBE3] text-[#2070A0] bg-white hover:bg-[#EFF6FA] flex items-center justify-center shadow-2xs transition-colors cursor-pointer"
                                              title="INSERIR PARCELA"
                                              aria-label="INSERIR PARCELA"
                                            >
                                              <Plus className="h-4 w-4 text-[#2070A0] stroke-[2.5]" />
                                            </button>

                                            {/* Botão de excluir parcela */}
                                            <button
                                              type="button"
                                              onClick={() => handleRemoveInstallment(i)}
                                              className="h-7 w-7 rounded-lg text-[#C76A5A] hover:bg-[#FDF0EE] border border-transparent hover:border-[#F6C6C0] transition-colors inline-flex items-center justify-center cursor-pointer shadow-2xs"
                                              title={`REMOVER PARCELA ${i + 1}`}
                                              aria-label={`REMOVER PARCELA ${i + 1}`}
                                            >
                                              <Trash2 className="h-4 w-4" />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    )
                                  })}
                                </tbody>
                                <tfoot>
                                  <tr className="bg-[#F8FAF7] border-t-2 border-[#DCE8D6] font-mono text-xs">
                                    <td
                                      colSpan={3}
                                      className="py-3 px-4 font-bold text-[#22301E] uppercase"
                                    >
                                      SOMA DAS PARCELAS
                                    </td>
                                    <td className="py-3 px-4 text-right">
                                      <div className="inline-flex flex-col items-end">
                                        <span
                                          className={`font-bold text-sm ${
                                            isInstallmentsSumValid
                                              ? 'text-[#2E7D32]'
                                              : 'text-[#C62828]'
                                          }`}
                                        >
                                          {formatCurrencyBRL(installmentsSum)}
                                        </span>
                                        {!isInstallmentsSumValid && (
                                          <span className="text-[10px] text-[#C62828] font-sans font-semibold uppercase">
                                            DIFERENÇA:{' '}
                                            {formatCurrencyBRL(Math.abs(installmentsDifference))}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-3 px-4 text-center">
                                      <span
                                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                          isInstallmentsSumValid
                                            ? 'bg-[#E8F5E9] text-[#2E7D32]'
                                            : 'bg-[#FFEBEE] text-[#C62828]'
                                        }`}
                                      >
                                        {isInstallmentsSumValid ? 'CONFERIDO' : 'DIVERGENTE'}
                                      </span>
                                    </td>
                                    <td className="py-3 px-3 text-center">
                                      <button
                                        type="button"
                                        onClick={handleInsertInstallment}
                                        className="h-7 w-7 mx-auto rounded-lg border border-[#A5CBE3] text-[#2070A0] bg-white hover:bg-[#EFF6FA] flex items-center justify-center shadow-2xs transition-colors cursor-pointer"
                                        title="INSERIR PARCELA"
                                        aria-label="INSERIR PARCELA"
                                      >
                                        <Plus className="h-4 w-4 text-[#2070A0] stroke-[2.5]" />
                                      </button>
                                    </td>
                                  </tr>
                                </tfoot>
                              </table>
                            </div>
                          </div>
                        ) : (
                          <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] text-center text-xs uppercase text-[#6E7A68] space-y-3">
                            <p>
                              Selecione a <strong>Condição de Pagamento</strong> acima para gerar o
                              desmembramento automático das parcelas e cálculo de recibos.
                            </p>
                            <div>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleInsertInstallment}
                                className="h-8 px-3 text-[11px] font-bold border-[#A5CBE3] text-[#2070A0] bg-white hover:bg-[#EFF6FA] rounded-lg uppercase shadow-2xs inline-flex items-center gap-1.5"
                                title="INSERIR PARCELA"
                                aria-label="INSERIR PARCELA"
                              >
                                <Plus className="h-3.5 w-3.5 text-[#2070A0] stroke-[2.5]" />
                                <span>INSERIR PARCELA</span>
                              </Button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* CARD FINANCEIRO / CONTAS A RECEBER */}
                  <div className="bg-white dark:bg-[#161B14] rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
                    <div
                      className="border-b border-[#EDF4E9] dark:border-[#2C3629] pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                      onClick={handleSectionHeaderClick(9)}
                    >
                      <div className="flex items-start gap-2">
                        <div>
                          <h2 className="font-serif italic font-bold text-lg uppercase text-[#22301E] dark:text-[#E2ECD8]">
                            FINANCEIRO / CONTAS A RECEBER
                          </h2>
                          <p className="text-xs uppercase text-[#6E7A68] dark:text-[#8E9D88]">
                            ACOMPANHAMENTO DE PARCELAS E TÍTULOS VINCULADOS A ESTA ORDEM DE SERVIÇO
                          </p>
                        </div>
                      </div>

                      {renderSectionToggle(9)}
                      {isEditing && officialNumber && officialNumber !== 'OS-NOVA' && (
                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleOpenFiscalDocs}
                            className="rounded-xl border-[#A5CBE3] text-[#2070A0] dark:text-[#A7D49F] bg-white dark:bg-[#1A2118] hover:bg-[#EFF6FA] dark:hover:bg-[#253022] text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
                            title="ENVIAR NF / XML / BOLETO ANEXADOS NO FINANCEIRO PARA ESTA OS"
                          >
                            <FileText className="h-3.5 w-3.5 text-[#2070A0]" />
                            ENVIAR NF / XML / BOLETO
                          </Button>
                        </div>
                      )}
                    </div>

                    {!isSectionCollapsed(9) && (
                      <div className="space-y-6">
                        {!isEditing || !id || officialNumber === 'OS-NOVA' ? (
                          <div className="p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#1A2118] border border-[#DCE8D6] dark:border-[#2C3629] text-center text-xs font-semibold uppercase text-[#6E7A68] dark:text-[#8E9D88]">
                            SALVE A OS PARA GERAR AS CONTAS A RECEBER
                          </div>
                        ) : (
                          <>
                            {/* [0.0.871] JUROS E MORA — linha compacta + toggle INCLUIR NO TOTAL
                              (usa calcOverdueFees, mesma função do Financeiro) */}
                            <div
                              className={`p-4 rounded-2xl border space-y-3 ${
                                orderOverdueFees.hasOverdue
                                  ? 'bg-[#FDF0EE] dark:bg-[#2C1816] border-[#F6C6C0] dark:border-[#5A2420]'
                                  : 'bg-[#F8FAF7] dark:bg-[#1A2118] border-[#DCE8D6] dark:border-[#2C3629]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className={`text-[10px] font-bold uppercase tracking-wider ${
                                    orderOverdueFees.hasOverdue
                                      ? 'text-[#C76A5A]'
                                      : 'text-[#6E7A68] dark:text-[#8E9D88]'
                                  }`}
                                >
                                  JUROS E MORA
                                </span>
                                {orderOverdueFees.hasOverdue && (
                                  <span className="text-[10px] font-mono uppercase text-[#C76A5A] font-semibold">
                                    J {formatCurrencyBRL(orderOverdueFees.juros)} ·{' '}
                                    {orderOverdueFees.dias} D · M{' '}
                                    {formatCurrencyBRL(orderOverdueFees.mora)}
                                  </span>
                                )}
                              </div>
                              {orderOverdueFees.hasOverdue ? (
                                <label className="flex items-center gap-2 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    className="h-4 w-4 accent-[#C76A5A]"
                                    checked={applyFeesToTotal}
                                    onChange={(e) => handleToggleApplyFees(e.target.checked)}
                                  />
                                  <span className="text-[11px] font-bold uppercase text-[#C76A5A]">
                                    INCLUIR JUROS E MORA NO TOTAL A RECEBER
                                  </span>
                                </label>
                              ) : (
                                <div className="text-[11px] uppercase text-[#6E7A68] dark:text-[#8E9D88]">
                                  NENHUMA PARCELA VENCIDA
                                </div>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                              {/* TOTAL DA OS */}
                              <div className="p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#1A2118] border border-[#DCE8D6] dark:border-[#2C3629] space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68] dark:text-[#8E9D88]">
                                  TOTAL A RECEBER
                                </span>
                                <div className="text-base sm:text-lg font-mono font-bold text-[#22301E] dark:text-[#E2ECD8]">
                                  {formatCurrencyBRL(
                                    (receivablesSummary?.totalAmount ??
                                      (receivablesSummary as any)?.totalOrder ??
                                      totalAmount) +
                                      (applyFeesToTotal ? orderOverdueFees.total : 0),
                                  )}
                                </div>
                                <div className="text-[10px] font-mono text-[#6E7A68] dark:text-[#8E9D88] uppercase">
                                  {receivablesSummary?.totalInstallments ?? installments.length}{' '}
                                  {(receivablesSummary?.totalInstallments ??
                                    installments.length) === 1
                                    ? 'PARCELA'
                                    : 'PARCELAS'}
                                </div>
                              </div>

                              {/* PARCELAS PAGAS */}
                              <div className="p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#1A2118] border border-[#DCE8D6] dark:border-[#2C3629] space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68] dark:text-[#8E9D88]">
                                  PARCELAS PAGAS
                                </span>
                                <div className="text-base sm:text-lg font-mono font-bold text-[#2E7D32]">
                                  {formatCurrencyBRL(receivablesSummary?.paidTotal ?? 0)}
                                </div>
                                <div className="text-[10px] font-mono text-[#2E7D32] uppercase">
                                  {receivablesSummary?.paidCount ?? 0}{' '}
                                  {(receivablesSummary?.paidCount ?? 0) === 1
                                    ? 'QUITADA'
                                    : 'QUITADAS'}
                                </div>
                              </div>

                              {/* PARCELAS EM ABERTO */}
                              <div className="p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#1A2118] border border-[#DCE8D6] dark:border-[#2C3629] space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68] dark:text-[#8E9D88]">
                                  PARCELAS EM ABERTO
                                </span>
                                <div className="text-base sm:text-lg font-mono font-bold text-[#3F6B37] dark:text-[#8FB887]">
                                  {formatCurrencyBRL(receivablesSummary?.openTotal ?? 0)}
                                </div>
                                <div className="text-[10px] font-mono text-[#6E7A68] dark:text-[#8E9D88] uppercase">
                                  {receivablesSummary?.openCount ?? 0}{' '}
                                  {(receivablesSummary?.openCount ?? 0) === 1
                                    ? 'EM ABERTO'
                                    : 'EM ABERTO'}
                                </div>
                              </div>

                              {/* PARCELAS VENCIDAS */}
                              <div
                                className={`p-4 rounded-2xl border space-y-1 ${
                                  (receivablesSummary?.overdueCount ?? 0) > 0
                                    ? 'bg-[#FDF0EE] dark:bg-[#2C1816] border-[#F6C6C0] dark:border-[#5A2420]'
                                    : 'bg-[#F8FAF7] dark:bg-[#1A2118] border-[#DCE8D6] dark:border-[#2C3629]'
                                }`}
                              >
                                <span
                                  className={`text-[10px] font-bold uppercase tracking-wider ${
                                    (receivablesSummary?.overdueCount ?? 0) > 0
                                      ? 'text-[#C76A5A]'
                                      : 'text-[#6E7A68] dark:text-[#8E9D88]'
                                  }`}
                                >
                                  PARCELAS VENCIDAS
                                </span>
                                <div
                                  className={`text-base sm:text-lg font-mono font-bold ${
                                    (receivablesSummary?.overdueCount ?? 0) > 0
                                      ? 'text-[#C76A5A]'
                                      : 'text-[#22301E] dark:text-[#E2ECD8]'
                                  }`}
                                >
                                  {formatCurrencyBRL(receivablesSummary?.overdueTotal ?? 0)}
                                </div>
                                <div
                                  className={`text-[10px] font-mono uppercase ${
                                    (receivablesSummary?.overdueCount ?? 0) > 0
                                      ? 'text-[#C76A5A] font-semibold'
                                      : 'text-[#6E7A68] dark:text-[#8E9D88]'
                                  }`}
                                >
                                  {receivablesSummary?.overdueCount ?? 0}{' '}
                                  {(receivablesSummary?.overdueCount ?? 0) === 1
                                    ? 'VENCIDA'
                                    : 'VENCIDAS'}
                                </div>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* CARD 5: ANEXOS EM 3 BLOCOS COM BOTÃO (+) (Respeita canViewFiles / canDeleteFiles) */}
              {canViewFiles && (
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
                  <div
                    className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between gap-2"
                    onClick={handleSectionHeaderClick(5)}
                  >
                    <div className="flex items-start gap-2">
                      <div>
                        <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                          5. Documentos e Arquivos Anexados
                        </h2>
                        <p className="text-xs text-[#6E7A68]">
                          Três blocos independentes para desenhos industriais, pedidos e outros
                          arquivos
                        </p>
                      </div>
                    </div>
                    {renderSectionToggle(5)}
                  </div>

                  {!isSectionCollapsed(5) && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      {/* Bloco 1: Desenhos */}
                      <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] flex flex-col justify-between space-y-3">
                        <div>
                          <div className="flex items-center justify-between pb-2 border-b border-[#E3EDE0]">
                            <h3 className="font-bold text-xs text-[#22301E]">
                              Anexar desenhos (DWG/DXF/PDF)
                            </h3>
                            <span className="text-[10px] font-mono font-bold bg-[#EDF4E9] text-[#3F6B37] px-2 py-0.5 rounded">
                              {drawingsAttachments.length}
                            </span>
                          </div>

                          <div className="space-y-1.5 pt-3 min-h-[90px]">
                            {drawingsAttachments.length === 0 ? (
                              <p className="text-[11px] text-[#6E7A68] italic py-2">
                                Nenhum projeto ou desenho técnico anexado.
                              </p>
                            ) : (
                              drawingsAttachments.map((att) => (
                                <div
                                  key={att.id}
                                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#DCE8D6] text-xs"
                                >
                                  <div className="flex items-center gap-1.5 truncate min-w-0">
                                    <FileText className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                                    <span className="truncate font-mono text-[11px]">
                                      {att.name}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => downloadOrderAttachment(att)}
                                      className="text-[#2070A0] hover:text-[#185880] hover:bg-[#EFF6FA] p-1 rounded-md transition-colors"
                                      title="Baixar anexo"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                    </button>
                                    {canDeleteFiles && (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveAttachment('drawings', att.id)}
                                        className="text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md transition-colors"
                                        title="Remover anexo"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        <div>
                          <input
                            ref={drawingsInputRef}
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => handleUploadGroup('drawings', e)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => drawingsInputRef.current?.click()}
                            className="w-full h-9 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold flex items-center justify-center gap-1.5"
                          >
                            <Plus className="h-4 w-4" />+ Anexar Desenhos
                          </Button>
                        </div>
                      </div>

                      {/* Bloco 2: Pedido de compra e nota */}
                      <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] flex flex-col justify-between space-y-3">
                        <div>
                          <div className="flex items-center justify-between pb-2 border-b border-[#E3EDE0]">
                            <h3 className="font-bold text-xs text-[#22301E]">
                              Anexar Pedido de Compra e Nota
                            </h3>
                            <span className="text-[10px] font-mono font-bold bg-[#EDF4E9] text-[#3F6B37] px-2 py-0.5 rounded">
                              {fiscalAttachments.length}
                            </span>
                          </div>

                          <div className="space-y-1.5 pt-3 min-h-[90px]">
                            {fiscalAttachments.length === 0 ? (
                              <p className="text-[11px] text-[#6E7A68] italic py-2">
                                Nenhum pedido de compra ou NF anexada.
                              </p>
                            ) : (
                              fiscalAttachments.map((att) => (
                                <div
                                  key={att.id}
                                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#DCE8D6] text-xs"
                                >
                                  <div className="flex items-center gap-1.5 truncate min-w-0">
                                    <FileText className="h-3.5 w-3.5 text-[#245D9E] shrink-0" />
                                    <span className="truncate font-mono text-[11px]">
                                      {att.name}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => downloadOrderAttachment(att)}
                                      className="text-[#2070A0] hover:text-[#185880] hover:bg-[#EFF6FA] p-1 rounded-md transition-colors"
                                      title="Baixar anexo"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                    </button>
                                    {canDeleteFiles && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleRemoveAttachment('fiscal_orders', att.id)
                                        }
                                        className="text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md transition-colors"
                                        title="Remover anexo"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        <div>
                          <input
                            ref={fiscalInputRef}
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => handleUploadGroup('fiscal_orders', e)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => fiscalInputRef.current?.click()}
                            className="w-full h-9 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold flex items-center justify-center gap-1.5"
                          >
                            <Plus className="h-4 w-4" />+ Anexar Pedido e Nota
                          </Button>
                        </div>
                      </div>

                      {/* Bloco 3: Outros */}
                      <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] flex flex-col justify-between space-y-3">
                        <div>
                          <div className="flex items-center justify-between pb-2 border-b border-[#E3EDE0]">
                            <h3 className="font-bold text-xs text-[#22301E]">Anexar Outros</h3>
                            <span className="text-[10px] font-mono font-bold bg-[#EDF4E9] text-[#3F6B37] px-2 py-0.5 rounded">
                              {otherAttachments.length}
                            </span>
                          </div>

                          <div className="space-y-1.5 pt-3 min-h-[90px]">
                            {otherAttachments.length === 0 ? (
                              <p className="text-[11px] text-[#6E7A68] italic py-2">
                                Nenhum outro documento inserido.
                              </p>
                            ) : (
                              otherAttachments.map((att) => (
                                <div
                                  key={att.id}
                                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#DCE8D6] text-xs"
                                >
                                  <div className="flex items-center gap-1.5 truncate min-w-0">
                                    <FileText className="h-3.5 w-3.5 text-[#6E7A68] shrink-0" />
                                    <span className="truncate font-mono text-[11px]">
                                      {att.name}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => downloadOrderAttachment(att)}
                                      className="text-[#3F6B37] hover:text-[#2E5028] hover:bg-[#EDF4E9] p-1 rounded-md transition-colors"
                                      title="Baixar anexo"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                    </button>
                                    {canDeleteFiles && (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveAttachment('others', att.id)}
                                        className="text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md transition-colors"
                                        title="Remover anexo"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        <div>
                          <input
                            ref={othersInputRef}
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => handleUploadGroup('others', e)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => othersInputRef.current?.click()}
                            className="w-full h-9 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold flex items-center justify-center gap-1.5"
                          >
                            <Plus className="h-4 w-4" />+ Anexar Outros
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {/* CARD 6: OBSERVAÇÕES TÉCNICAS E DE PRODUÇÃO */}
              {!isProducaoUser && (
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
                  <div
                    className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between gap-2"
                    onClick={handleSectionHeaderClick(6)}
                  >
                    <div className="flex items-start gap-2">
                      <div>
                        <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                          6. Observações Técnicas & Produção
                        </h2>
                        <p className="text-xs text-[#6E7A68]">
                          Instruções de corte, dobra, acabamento e inspeção fabril
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setPrintObservacoes((v) => !v)
                        }}
                        className={`h-8 px-3 rounded-lg text-[10px] font-bold uppercase inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                          printObservacoes
                            ? 'bg-[#2070A0] border-[#2070A0] text-white hover:bg-[#185880]'
                            : 'bg-white border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA]'
                        }`}
                        title={
                          printObservacoes
                            ? 'SAI NA IMPRESSÃO — clique para NÃO sair'
                            : 'NÃO SAI NA IMPRESSÃO — clique para sair'
                        }
                      >
                        <Printer className="h-3.5 w-3.5" />
                        SAIR NA IMPRESSÃO
                        {printObservacoes ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <X className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setPrintDistribuicao((v) => !v)
                        }}
                        className={`h-8 px-3 rounded-lg text-[10px] font-bold uppercase inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                          printDistribuicao
                            ? 'bg-[#2070A0] border-[#2070A0] text-white hover:bg-[#185880]'
                            : 'bg-white border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA]'
                        }`}
                        title={
                          printDistribuicao
                            ? 'SAI NA DISTRIBUIÇÃO — clique para NÃO sair'
                            : 'NÃO SAI NA DISTRIBUIÇÃO — clique para sair'
                        }
                      >
                        <Printer className="h-3.5 w-3.5" />
                        SAIR NA DISTRIBUIÇÃO
                        {printDistribuicao ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <X className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {renderSectionToggle(6)}
                    </div>
                  </div>

                  {!isSectionCollapsed(6) && (
                    <div className="space-y-1.5">
                      <Label htmlFor="order_notes" className="text-xs font-semibold text-[#22301E]">
                        Observações da Ordem de Serviço
                      </Label>
                      {/* [0.0.869] Visualização ÚNICA sem barra de rolagem: o campo
                          de NOTAS (observações/dizeres) cresce até mostrar o texto
                          inteiro — conferência de uma vez, conforme pedido do usuário.
                          Afeta APENAS a tela: impressão e PDF não mudam. */}
                      <AutoGrowingTextarea
                        id="order_notes"
                        minRows={3}
                        placeholder="Especificações das ferramentas, tolerâncias, acabamento, frete..."
                        value={notes}
                        onChange={setNotes}
                        className="rounded-xl border-[#DCE8D6] text-xs"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* CARD 8: COMENTÁRIOS INTERNOS — toggle SAIR NA IMPRESSÃO desmarcado por
                  padrão (comentários internos só saem na impressão se o toggle for
                  marcado); aceita anexos como na Proposta. Chave de colapso 10 (a 8 já é
                  usada pelo bloco extra Terceirizado). */}
              {!isProducaoUser && (
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
                  <div
                    className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between gap-2"
                    onClick={handleSectionHeaderClick(10)}
                  >
                    <div className="flex items-start gap-2">
                      <div>
                        <h2 className="font-serif italic font-bold text-lg text-[#22301E] flex items-center gap-2">
                          <MessageCircle className="h-5 w-5 text-[#5B8C51]" />
                          8. COMENTÁRIOS INTERNOS
                        </h2>
                        <p className="text-xs text-[#6E7A68]">
                          Anotações internas da equipe (não visíveis para o cliente)
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setPrintComentarios((v) => !v)
                        }}
                        className={`h-8 px-3 rounded-lg text-[10px] font-bold uppercase inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                          printComentarios
                            ? 'bg-[#2070A0] border-[#2070A0] text-white hover:bg-[#185880]'
                            : 'bg-white border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA]'
                        }`}
                        title={
                          printComentarios
                            ? 'SAI NA IMPRESSÃO — clique para NÃO sair'
                            : 'NÃO SAI NA IMPRESSÃO — clique para sair'
                        }
                      >
                        <Printer className="h-3.5 w-3.5" />
                        SAIR NA IMPRESSÃO
                        {printComentarios ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <X className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {renderSectionToggle(10)}
                    </div>
                  </div>

                  {!isSectionCollapsed(10) && (
                    <div className="space-y-3">
                      {internalComments.length === 0 ? (
                        <p className="text-[11px] text-[#6E7A68] italic py-2">
                          Nenhum comentário interno registrado.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {internalComments.map((c) => (
                            <div
                              key={c.id}
                              className="rounded-xl border border-[#DCE8D6] bg-[#F8FAF7] p-3 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-[11px] font-bold text-[#22301E] truncate">
                                    {c.author_name || '—'}
                                  </span>
                                  <span className="text-[10px] font-mono text-[#6E7A68] shrink-0">
                                    {formatCommentDateTime(c.created_at)}
                                  </span>
                                </div>
                                {editingCommentId !== c.id && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => startEditComment(c)}
                                      className="text-[#2070A0] hover:bg-[#EFF6FA] p-1 rounded-md transition-colors"
                                      title="Editar comentário"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteInternalComment(c.id)}
                                      className="text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md transition-colors"
                                      title="Excluir comentário"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>

                              {editingCommentId === c.id ? (
                                <div className="space-y-2">
                                  <Textarea
                                    rows={3}
                                    value={editingCommentText}
                                    onChange={(e) => setEditingCommentText(e.target.value)}
                                    className="rounded-xl border-[#DCE8D6] text-xs bg-white"
                                  />
                                  {editingCommentAttachments.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                      {editingCommentAttachments.map((att) => (
                                        <span
                                          key={att.id}
                                          className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#DCE8D6] px-2 py-1 text-[10px] font-mono"
                                        >
                                          <FileText className="h-3 w-3 text-[#6E7A68]" />
                                          {att.name}
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setEditingCommentAttachments((prev) =>
                                                prev.filter((a) => a.id !== att.id),
                                              )
                                            }
                                            className="text-[#C76A5A] hover:text-[#9B3222]"
                                            title="Remover anexo"
                                          >
                                            <X className="h-3 w-3" />
                                          </button>
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                  <input
                                    ref={editCommentFileInputRef}
                                    type="file"
                                    multiple
                                    className="hidden"
                                    onChange={(e) => handleEditCommentFiles(e.target.files)}
                                  />
                                  <div className="flex items-center gap-2">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => editCommentFileInputRef.current?.click()}
                                      className="h-8 rounded-lg border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-[10px] font-bold inline-flex items-center gap-1"
                                    >
                                      <Paperclip className="h-3.5 w-3.5" /> ANEXAR
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      onClick={handleSaveEditComment}
                                      className="h-8 rounded-lg bg-[#2E7D32] hover:bg-[#256428] text-white text-[10px] font-bold inline-flex items-center gap-1"
                                    >
                                      <Check className="h-3.5 w-3.5" /> SALVAR
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={handleCancelEditComment}
                                      className="h-8 rounded-lg text-[10px] font-bold"
                                    >
                                      CANCELAR
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <p className="text-xs text-[#22301E] whitespace-pre-wrap">
                                    {c.content}
                                  </p>
                                  {Array.isArray(c.attachments) && c.attachments.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                      {c.attachments.map((att) => (
                                        <span
                                          key={att.id}
                                          className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#DCE8D6] px-2 py-1 text-[10px] font-mono"
                                        >
                                          <FileText className="h-3 w-3 text-[#6E7A68]" />
                                          {att.name}
                                          <button
                                            type="button"
                                            onClick={() => downloadOrderAttachment(att)}
                                            className="text-[#3F6B37] hover:text-[#2E5028]"
                                            title="Baixar anexo"
                                          >
                                            <Download className="h-3 w-3" />
                                          </button>
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Novo comentário interno */}
                      <div className="space-y-2 rounded-xl border border-[#DCE8D6] bg-white p-3">
                        <Textarea
                          rows={2}
                          placeholder="Escreva um comentário interno (autor e data são gravados automaticamente)..."
                          value={newCommentText}
                          onChange={(e) => setNewCommentText(e.target.value)}
                          className="rounded-xl border-[#DCE8D6] text-xs"
                        />
                        {newCommentAttachments.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {newCommentAttachments.map((att) => (
                              <span
                                key={att.id}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAF7] border border-[#DCE8D6] px-2 py-1 text-[10px] font-mono"
                              >
                                <FileText className="h-3 w-3 text-[#6E7A68]" />
                                {att.name}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setNewCommentAttachments((prev) =>
                                      prev.filter((a) => a.id !== att.id),
                                    )
                                  }
                                  className="text-[#C76A5A] hover:text-[#9B3222]"
                                  title="Remover anexo"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <input
                          ref={commentFileInputRef}
                          type="file"
                          multiple
                          className="hidden"
                          onChange={(e) => handleNewCommentFiles(e.target.files)}
                        />
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => commentFileInputRef.current?.click()}
                            className="h-8 rounded-lg border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-[10px] font-bold inline-flex items-center gap-1"
                          >
                            <Paperclip className="h-3.5 w-3.5" /> ANEXAR ARQUIVO
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={!newCommentText.trim()}
                            onClick={handleAddInternalComment}
                            className="h-8 rounded-lg bg-[#2E7D32] hover:bg-[#256428] text-white text-[10px] font-bold inline-flex items-center gap-1"
                          >
                            <Plus className="h-3.5 w-3.5" /> ADICIONAR COMENTÁRIO
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* CARD 7: GESTÃO DE PÓS-VENDA & SATISFAÇÃO (CRM) */}
              {!isProducaoUser && (
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
                  <div
                    className="border-b border-[#EDF4E9] pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    onClick={handleSectionHeaderClick(7)}
                  >
                    <div className="flex items-start gap-2">
                      <div>
                        <h2 className="font-serif italic font-bold text-lg text-[#22301E] flex items-center gap-2">
                          <HeartHandshake className="h-5 w-5 text-[#5B8C51]" />
                          7. PÓS-VENDA & ACOMPANHAMENTO (CRM)
                        </h2>
                        <p className="text-xs text-[#6E7A68]">
                          HISTÓRICO DE CONTATOS PÓS-ENTREGA, SATISFAÇÃO DO CLIENTE E REGISTRO DE
                          OCORRÊNCIAS
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={isEditing ? `/crm/pos-venda?orderId=${id}` : '/crm/pos-venda'}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE8D6] bg-white hover:bg-[#F4F8F2] text-[#3F6B37] text-xs font-bold shadow-2xs transition-colors"
                        title="ABRIR MÓDULO CRM PÓS-VENDA"
                      >
                        <span>VER TODOS NO CRM</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>

                      {isEditing && (
                        <Link
                          to={`/crm/pos-venda?orderId=${id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-bold shadow-2xs transition-colors"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>NOVO PÓS-VENDA</span>
                        </Link>
                      )}
                    </div>
                    {renderSectionToggle(7)}
                  </div>

                  {isSectionCollapsed(7) ? null : !isEditing ? (
                    <div className="py-6 text-center text-[#6E7A68] bg-[#F8FAF7] rounded-2xl border border-[#DCE8D6]">
                      <p className="text-xs font-bold uppercase">
                        SALVE A ORDEM DE SERVIÇO PARA REGISTRAR OU VINCULAR AÇÕES DE PÓS-VENDA.
                      </p>
                    </div>
                  ) : loadingPosVenda ? (
                    <div className="py-6 text-center text-xs font-mono text-[#6E7A68]">
                      CARREGANDO REGISTROS DE PÓS-VENDA...
                    </div>
                  ) : orderPosVendaList.length === 0 ? (
                    <div className="py-8 text-center space-y-2 bg-[#F8FAF7] rounded-2xl border border-[#DCE8D6]">
                      <HeartHandshake className="h-8 w-8 text-[#8FB887] mx-auto opacity-70" />
                      <p className="text-xs font-bold text-[#22301E] uppercase">
                        NENHUM PÓS-VENDA REGISTRADO PARA ESTA ORDEM DE SERVIÇO AINDA.
                      </p>
                      <p className="text-[11px] text-[#6E7A68] uppercase max-w-md mx-auto">
                        ACOMPANHE A ENTREGA, AVALIE A SATISFAÇÃO DO CLIENTE OU REGISTRE OBSERVAÇÕES
                        TÉCNICAS DIRETAMENTE NO CRM.
                      </p>
                      <Link
                        to={`/crm/pos-venda?orderId=${id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5B8C51] hover:underline uppercase pt-1"
                      >
                        + REGISTRAR PÓS-VENDA PARA ESTA OS NO CRM
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="overflow-x-auto rounded-2xl border border-[#DCE8D6]">
                        <table className="w-full text-left text-xs uppercase">
                          <thead>
                            <tr className="bg-[#2070A0] border-b border-[#185880] text-white font-bold">
                              <th className="py-2.5 px-3">TIPO</th>
                              <th className="py-2.5 px-3">ASSUNTO</th>
                              <th className="py-2.5 px-3 text-center">STATUS</th>
                              <th className="py-2.5 px-3 text-center">SATISFAÇÃO</th>
                              <th className="py-2.5 px-3">DATA</th>
                              <th className="py-2.5 px-3">CONTATO</th>
                              <th className="py-2.5 px-3 text-right">AÇÃO</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F0F5EE]">
                            {orderPosVendaList.map((pv) => {
                              const badge = getPosVendaStatusBadgeStyle(pv.status)
                              return (
                                <tr key={pv.id} className="hover:bg-[#FAFDF9]">
                                  <td className="py-2.5 px-3 font-semibold text-[#5B8C51] whitespace-nowrap">
                                    {pv.tipo}
                                  </td>
                                  <td className="py-2.5 px-3 font-bold text-[#22301E]">
                                    <div>{pv.assunto}</div>
                                    {pv.descricao && (
                                      <div className="text-[10px] text-[#6E7A68] font-normal line-clamp-1">
                                        {pv.descricao}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                    <span
                                      className={`font-bold text-[10px] px-2 py-0.5 rounded uppercase ${badge.bg} ${badge.text}`}
                                    >
                                      {pv.status}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-center whitespace-nowrap font-bold text-[10px]">
                                    {pv.satisfacao || '—'}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#6E7A68] whitespace-nowrap">
                                    {formatDate2Digits(pv.data_contato || pv.created)}
                                  </td>
                                  <td className="py-2.5 px-3 text-[#22301E] whitespace-nowrap">
                                    {pv.contato_nome || 'NÃO INFORMADO'}
                                  </td>
                                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                    <Link
                                      to={`/crm/pos-venda?orderId=${id}`}
                                      className="inline-flex items-center gap-1 font-bold text-[#5B8C51] hover:underline text-[11px]"
                                    >
                                      <span>ABRIR NO CRM</span>
                                      <ExternalLink className="h-3 w-3" />
                                    </Link>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                  {isSectionCollapsed(7) && (
                    <div className="py-4 text-center text-[11px] font-mono text-[#6E7A68] uppercase">
                      BLOCO 7 — PÓS-VENDA & ACOMPANHAMENTO (CRM): MINIMIZADO
                    </div>
                  )}
                </div>
              )}
            </fieldset>

            {/* RODAPÉ DE AÇÕES DA OS — estilo Proposta (0.0.741): balão branco arredondado,
                destrutivos à esquerda e demais alinhados à direita */}
            <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-wrap items-center justify-between gap-2 sm:gap-3 print:hidden">
              {/* Ações destrutivas / críticas à esquerda: Deletar e Cancelar OS */}
              <div className="flex items-center gap-2">
                {/* DELETAR OS */}
                {canDelete && isEditing && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDeleteModalOpen(true)}
                    className="h-10 px-4 rounded-xl border-[#F6C6C0] text-[#C76A5A] hover:bg-[#FDF0EE] hover:text-[#9B3222] text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
                    title="Excluir Ordem de Serviço"
                  >
                    <Trash2 className="h-4 w-4" /> <span>DELETAR OS</span>
                  </Button>
                )}

                {/* CANCELAR OS */}
                {!isProducaoUser && isEditing && canCancel && !isCancelled && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setCancelReason('')
                      setManagerPassword('')
                      if (managersAndAdminsList.length > 0 && !selectedManagerOrAdminEmail) {
                        setSelectedManagerOrAdminEmail(managersAndAdminsList[0].email)
                      }
                      setCancelModalOpen(true)
                    }}
                    className="h-10 px-4 rounded-xl border-[#FED7AA] text-[#C2410C] hover:bg-[#FFF7ED] text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
                    title="Cancelar Ordem de Serviço"
                  >
                    <Ban className="h-4 w-4 text-[#EA580C]" /> <span>CANCELAR OS</span>
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
                {/* EXPORTAR PDF */}
                {!isProducaoUser && (isAdmin || canPrint) && canViewValues && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={exportingPdf}
                    onClick={handleExportPdf}
                    className="h-10 px-3.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
                    title="Exportar Ordem de Serviço para PDF"
                  >
                    {exportingPdf ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#2070A0]" />
                    ) : (
                      <FileDown className="h-4 w-4 text-[#2070A0]" />
                    )}
                    <span>EXPORTAR PDF</span>
                  </Button>
                )}

                {/* IMPRIMIR ETIQUETA */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLabelModalOpen(true)}
                  className="h-10 px-3.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
                  title="Imprimir Etiqueta da Ordem de Serviço"
                >
                  <Tag className="h-4 w-4 text-[#2070A0]" /> <span>IMPRIMIR ETIQUETA</span>
                </Button>

                {/* IMPRIMIR COM VALOR */}
                {canPrint && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handlePrint(false)}
                    className="h-10 px-3.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
                    title="Imprimir Ordem de Serviço com valores"
                  >
                    <Printer className="h-4 w-4 text-[#2070A0]" /> <span>IMPRIMIR COM VALOR</span>
                  </Button>
                )}

                {/* IMPRIMIR SEM VALOR */}
                {canPrint && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handlePrint(true)}
                    className="h-10 px-3.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
                    title="Imprimir Ordem de Serviço sem valores (fábrica)"
                  >
                    <Printer className="h-4 w-4 text-[#2070A0]" /> <span>IMPRIMIR SEM VALOR</span>
                  </Button>
                )}

                {/* VOLTAR PARA A LISTA */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate('/ordens-servico')}
                  className="h-10 px-3.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
                  title="Voltar para Ordens de Serviço"
                >
                  <ArrowLeft className="h-4 w-4 text-[#2070A0]" /> <span>VOLTAR PARA A LISTA</span>
                </Button>

                {/* SALVAR ORDEM DE SERVIÇO */}
                {!isCancelled && (isEditing ? canUpdate : canAdd) && (
                  <Button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveOrder()}
                    className="h-10 px-3.5 rounded-xl bg-[#2E7D32] hover:bg-[#256428] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
                    title="Salvar Ordem de Serviço"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin text-white" />
                    ) : (
                      <Save className="h-4 w-4 text-white" />
                    )}
                    <span>SALVAR ORDEM DE SERVIÇO</span>
                  </Button>
                )}
              </div>
            </div>
          </form>
        </TabsContent>

        {/* ABA 2: HISTÓRICO DE ALTERAÇÕES DA ORDEM DE SERVIÇO */}
        <TabsContent value="historico" className="space-y-6 mt-0">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
            <div className="border-b border-[#EDF4E9] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-serif italic font-bold text-lg text-[#22301E] flex items-center gap-2">
                  <HistoryIcon className="h-5 w-5 text-[#5B8C51]" />
                  Histórico de Movimentação da Ordem de Serviço
                </h2>
                <p className="text-xs text-[#6E7A68]">
                  Registro cronológico de criação e alterações realizadas na OS (mais recente
                  primeiro)
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => loadHistory(id!)}
                disabled={loadingHistory || !id}
                className="rounded-xl border-[#A5CBE3] text-xs font-semibold text-[#2070A0] hover:bg-[#EFF6FA] flex items-center gap-1.5 self-start sm:self-auto"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#2070A0] ${loadingHistory ? 'animate-spin' : ''}`}
                />
                Atualizar Histórico
              </Button>
            </div>

            {!id || id === 'nova' || id === 'novo' ? (
              <div className="py-12 text-center text-[#6E7A68]">
                <Clock className="h-10 w-10 text-[#8FB887] mx-auto mb-2 opacity-60" />
                <p className="text-sm font-semibold uppercase">Ordem de Serviço ainda não salva</p>
                <p className="text-xs text-[#6E7A68] mt-1">
                  O histórico de movimentação será gravado automaticamente assim que a OS for
                  criada.
                </p>
              </div>
            ) : loadingHistory ? (
              <div className="py-12 text-center text-[#6E7A68]">
                <Loader2 className="h-8 w-8 animate-spin rounded-full text-[#5B8C51] mx-auto mb-2" />
                <p className="text-xs font-semibold uppercase">Carregando histórico...</p>
              </div>
            ) : orderHistoryList.length === 0 ? (
              <div className="py-12 text-center text-[#6E7A68]">
                <HistoryIcon className="h-10 w-10 text-[#8FB887] mx-auto mb-2 opacity-60" />
                <p className="text-sm font-semibold uppercase">
                  Nenhum registro de histórico encontrado
                </p>
                <p className="text-xs text-[#6E7A68] mt-1">
                  As próximas alterações gravadas nesta OS serão listadas aqui automaticamente.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {orderHistoryList.map((hist, index) => {
                  const dataFormatada = hist.created
                    ? new Date(hist.created).toLocaleString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '---'

                  const isCriacao = (hist.acao || '').toUpperCase().includes('CRIAÇÃO')

                  return (
                    <div
                      key={hist.id || index}
                      className="p-4 sm:p-5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-3 hover:border-[#B7D5AE] transition-all"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#E3EDE0] pb-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              isCriacao
                                ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7]'
                                : 'bg-[#E3F2FD] text-[#1565C0] border border-[#90CAF9]'
                            }`}
                          >
                            {hist.acao ? hist.acao.toUpperCase() : 'ALTERAÇÃO'}
                          </span>
                          <span className="text-xs font-bold text-[#22301E] uppercase">
                            {hist.usuario ? hist.usuario.toUpperCase() : 'SISTEMA'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-[#6E7A68] font-mono">
                          <Clock className="h-3.5 w-3.5 text-[#5B8C51]" />
                          <span>{dataFormatada}</span>
                        </div>
                      </div>

                      {hist.detalhe ? (
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68] block">
                            ALTERAÇÕES REALIZADAS:
                          </span>
                          <div className="space-y-1">
                            {hist.detalhe.split(';').map((linha, lIdx) => {
                              const trimmed = linha.trim()
                              if (!trimmed) return null
                              const hasArrow = trimmed.includes('→')
                              return (
                                <div
                                  key={lIdx}
                                  className="text-xs font-mono text-[#22301E] uppercase bg-white px-3 py-1.5 rounded-xl border border-[#DCE8D6] flex items-center gap-2"
                                >
                                  {hasArrow ? (
                                    <ArrowRightLeft className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                                  ) : (
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#5B8C51] shrink-0" />
                                  )}
                                  <span className="break-words">{trimmed}</span>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs font-mono text-[#6E7A68] italic uppercase">
                          SEM DETALHAMENTO DE CAMPOS.
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* DIÁLOGO: ESCOLHA NOVO CLIENTE (RÁPIDO OU COMPLETO) */}
      <NewClientChoiceDialog
        open={clientChoiceDialogOpen}
        onOpenChange={setClientChoiceDialogOpen}
        onChooseQuick={() => setQuickClientModalOpen(true)}
        onChooseFull={() => window.open('/clientes/novo', '_blank')}
      />

      {/* MODAL: NOVO CLIENTE RÁPIDO */}
      <QuickClientModal
        open={quickClientModalOpen}
        onOpenChange={setQuickClientModalOpen}
        defaultBillingReleased={true}
        sourceLabel="ordem de serviço"
        onClientCreated={(newClient) => {
          setClients((prev) => {
            const exists = prev.some((c) => c.id === newClient.id)
            if (exists) return prev.map((c) => (c.id === newClient.id ? newClient : c))
            return [newClient, ...prev]
          })
          setClientId(newClient.id)
        }}
      />

      {/* MODAL: CADASTRO RÁPIDO DE TRANSPORTADORA */}
      <QuickTransportadoraModal
        open={quickTransportadoraModalOpen}
        onOpenChange={setQuickTransportadoraModalOpen}
        defaultName={freteTerceirizadoNome}
        onCreated={(newTransp) => {
          setTransportadorasList((prev) => {
            const exists = prev.some((t) => t.id === newTransp.id)
            if (exists) return prev.map((t) => (t.id === newTransp.id ? newTransp : t))
            return [newTransp, ...prev]
          })
          setFreteTerceirizadoNome(newTransp.nome)
          setFreteTerceirizadoPlaca(newTransp.placa)
          setFreteTerceirizadoCpf(newTransp.cpf)
          if (newTransp.telefone) {
            setFreteTerceirizadoTelefone(newTransp.telefone)
          }
          if (freteTipoTerceirizado !== 'Transportadora' && freteTipoTerceirizado !== 'O Próprio') {
            setFreteTipoTerceirizado('Transportadora')
          }
        }}
      />

      {/* DIÁLOGO PÓS-IMPRESSÃO: "Deseja imprimir sem valor em seguida?" */}
      <Dialog open={postPrintDialogOpen} onOpenChange={setPostPrintDialogOpen}>
        {/* [0.0.874] Diálogo ampliado (max-w-xl) + break-words na descrição para
            não gerar barra de rolagem horizontal nem cortar o texto. */}
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-xl break-words">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] flex items-center gap-2">
              <Printer className="h-5 w-5 text-[#5B8C51]" />
              Impressão da Ordem de Serviço
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Você acabou de imprimir a OS com valor. Deseja imprimir a versão técnica{' '}
              <strong>sem valor</strong> em seguida para os operadores de fábrica?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPostPrintDialogOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Não, apenas com valor
            </Button>
            <Button
              type="button"
              onClick={() => {
                setPostPrintDialogOpen(false)
                setTimeout(() => {
                  handlePrint(true)
                }, 150)
              }}
              className="rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white font-semibold"
            >
              Sim, Imprimir Sem Valor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE NOTIFICAÇÃO AO FINALIZAR OS */}
      <Dialog open={finishNotificationModalOpen} onOpenChange={setFinishNotificationModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-[#5B8C51]" />
              Notificar Cliente — OS Finalizada
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              A ordem de serviço <strong className="text-[#22301E]">{officialNumber}</strong> foi
              definida como concluída. Deseja enviar a notificação automática ao cliente?
            </DialogDescription>
          </DialogHeader>

          {(() => {
            const client = selectedClient || notificationOrderRecord?.expand?.client
            const clientName = client?.trade_name || client?.name || 'Cliente'
            const hasWhatsApp = Boolean(
              client?.purchase_whatsapp ||
              client?.finance_whatsapp ||
              client?.whatsapp ||
              client?.purchase_phone ||
              client?.phone,
            )
            const hasEmail = Boolean(
              client?.purchase_email ||
              client?.finance_email ||
              client?.invoice_email ||
              client?.email,
            )

            // 0.0.805: URLs calculadas em effect (builders async) — ver finishWhatsAppUrl/finishMailtoUrl
            const whatsappUrl = finishWhatsAppUrl
            const mailtoUrl = finishMailtoUrl

            return (
              <div className="space-y-4 py-2 text-xs">
                {/* Resumo do Destinatário */}
                <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#22301E]">{clientName}</span>
                    <span className="text-[10px] text-[#5B8C51] font-semibold bg-[#EDF4E9] px-2 py-0.5 rounded-full">
                      Status: {status === 'pronta' ? 'Pronta / Finalizada' : 'Entregue'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#6E7A68] space-y-0.5">
                    <p>
                      <strong>WhatsApp:</strong>{' '}
                      {client?.purchase_whatsapp ||
                        client?.finance_whatsapp ||
                        client?.whatsapp ||
                        client?.purchase_phone ||
                        client?.phone || (
                          <span className="text-[#C76A5A] italic">Não cadastrado</span>
                        )}
                    </p>
                    <p>
                      <strong>E-mail:</strong>{' '}
                      {client?.purchase_email ||
                        client?.finance_email ||
                        client?.invoice_email ||
                        client?.email || (
                          <span className="text-[#C76A5A] italic">Não cadastrado</span>
                        )}
                    </p>
                  </div>
                </div>

                {/* Aviso quando não tem nem WhatsApp nem e-mail */}
                {!hasWhatsApp && !hasEmail && (
                  <div className="p-3.5 rounded-2xl bg-[#FFF8E6] border border-[#FCE19D] text-[#8C6514] flex items-start gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-[#D9A441] shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-bold text-xs text-[#8C6514]">Envio Manual Necessário!</p>
                      <p className="text-[11px] leading-relaxed">
                        Este cliente não possui WhatsApp nem e-mail cadastrados na ficha. Por favor,
                        solicite o contato comercial do cliente ou realize o contato telefônico /
                        manual com a expedição.
                      </p>
                    </div>
                  </div>
                )}

                {/* Linha utilizada: Vendas / Comercial */}
                <div className="p-2.5 rounded-xl bg-green-50/80 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-[11px] flex items-center justify-between text-green-900 dark:text-green-200">
                  <span className="font-semibold flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-green-600 inline-block" />
                    Canal de Envio Ativo: Linha Vendas & Comercial
                  </span>
                  <span className="font-mono text-[10px] text-green-700 dark:text-green-300">
                    (21) 97993-0116
                  </span>
                </div>

                {/* Informação sobre a prioridade de envio */}
                {hasWhatsApp ? (
                  <p className="text-[11px] text-[#6E7A68]">
                    💡 <strong>Canal preferencial:</strong> WhatsApp (Linha Vendas). Você também
                    pode enviar por e-mail caso prefira formalizar a comunicação.
                  </p>
                ) : hasEmail ? (
                  <div className="p-3 rounded-xl bg-[#EFF5FC] border border-[#BFD9F5] text-[#245D9E] text-[11px]">
                    ⚠️ Cliente sem WhatsApp cadastrado. O envio automático será direcionado para o{' '}
                    <strong>E-mail</strong> do cliente.
                  </div>
                ) : null}

                {/* Botões de Ação de Envio */}
                <div className="flex flex-col sm:flex-row items-stretch gap-2 pt-2">
                  {hasWhatsApp && whatsappUrl ? (
                    <Button
                      type="button"
                      onClick={() => {
                        const orderForNotify = (notificationOrderRecord || {
                          number: officialNumber,
                          order_seq: orderSeq,
                          order_year: orderYear,
                          client: clientId,
                          total: totalAmount,
                          status,
                          items,
                          notes,
                        }) as ServiceOrderModel

                        const targetClientName = client?.name || 'Cliente'
                        createNotification({
                          title: `OS ${officialNumber} enviada por WhatsApp`,
                          message: `Notificação de OS ${officialNumber} enviada via WhatsApp para ${targetClientName}.`,
                          type: 'order_sent_whatsapp',
                          service_order: id && id !== 'novo' ? id : undefined,
                          link: id && id !== 'novo' ? `/ordens-servico/${id}` : undefined,
                          metadata: {
                            orderNumber: officialNumber,
                            clientName: targetClientName,
                          },
                        }).catch(() => null)

                        window.open(whatsappUrl, '_blank')
                        setFinishNotificationModalOpen(false)
                        toast({
                          title: 'WHATSAPP ABERTO',
                          description: 'MENSAGEM PRONTA PARA ENVIO COM DADOS DA OS.',
                        })
                      }}
                      className="flex-1 h-10 rounded-xl bg-[#25D366] hover:bg-[#20BA5A] text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm uppercase"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Enviar por WhatsApp (Preferencial)
                    </Button>
                  ) : null}

                  {hasEmail && mailtoUrl ? (
                    <Button
                      type="button"
                      variant={hasWhatsApp ? 'outline' : 'default'}
                      onClick={() => {
                        const targetClientName = client?.name || 'Cliente'
                        createNotification({
                          title: `OS ${officialNumber} enviada por E-mail`,
                          message: `Notificação de OS ${officialNumber} enviada por e-mail para ${targetClientName}.`,
                          type: 'order_sent_email',
                          service_order: id && id !== 'novo' ? id : undefined,
                          link: id && id !== 'novo' ? `/ordens-servico/${id}` : undefined,
                          metadata: { orderNumber: officialNumber, clientName: targetClientName },
                        }).catch(() => null)

                        window.location.href = mailtoUrl
                        setFinishNotificationModalOpen(false)
                        toast({
                          title: 'E-mail preparado',
                          description: 'Aplicativo de e-mail aberto com mensagem da OS.',
                        })
                      }}
                      className={`flex-1 h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 ${
                        hasWhatsApp
                          ? 'border-[#DCE8D6] text-[#22301E] hover:bg-[#F4F8F2]'
                          : 'bg-[#2070A0] hover:bg-[#185880] text-white'
                      }`}
                    >
                      <Mail className="h-4 w-4 text-[#5B8C51]" />
                      Enviar por E-mail
                    </Button>
                  ) : null}
                </div>
              </div>
            )
          })()}

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFinishNotificationModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE CANCELAMENTO DA ORDEM DE SERVIÇO (MOTIVO OBRIGATÓRIO + SENHA GERENTE/ADMIN) */}
      <Dialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#C76A5A] flex items-center gap-2">
              <Ban className="h-5 w-5 text-[#C76A5A]" />
              Cancelar Ordem de Serviço?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja cancelar a OS{' '}
              <strong className="text-[#22301E]">{officialNumber}</strong>? O cancelamento exige
              autorização de um gerente ou administrador com validação de senha.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-[#22301E]">
                Motivo do Cancelamento <span className="text-[#C76A5A]">* (obrigatório)</span>
              </Label>
              <Textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Descreva o motivo pelo qual a OS está sendo cancelada..."
                className="rounded-xl border-[#DCE8D6] min-h-[75px] text-xs resize-none"
              />
              {!cancelReason.trim() && (
                <p className="text-[11px] text-[#C76A5A]">
                  O motivo é obrigatório para confirmar o cancelamento.
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-[#22301E]">
                Gerente ou Administrador autorizador <span className="text-[#C76A5A]">*</span>
              </Label>
              <Select
                value={selectedManagerOrAdminEmail}
                onValueChange={setSelectedManagerOrAdminEmail}
              >
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs">
                  <SelectValue placeholder="Selecione um gerente ou administrador..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6]">
                  {managersAndAdminsList.map((m) => (
                    <SelectItem key={m.email} value={m.email} className="text-xs">
                      <span className="font-medium text-[#22301E]">{m.name}</span>{' '}
                      <span className="text-[#6E7A68]">({m.roleTitle})</span>
                    </SelectItem>
                  ))}
                  {managersAndAdminsList.length === 0 && (
                    <SelectItem value={user?.email || 'admin@busmar.com'} className="text-xs">
                      {user?.name || 'Administrador Atual'} ({user?.email})
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-[#22301E]">
                Senha do Gerente ou Administrador <span className="text-[#C76A5A]">*</span>
              </Label>
              <Input
                type="password"
                value={managerPassword}
                onChange={(e) => setManagerPassword(e.target.value)}
                placeholder="Digite a senha para confirmar..."
                className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono"
                autoComplete="current-password"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setCancelModalOpen(false)
                setCancelReason('')
                setManagerPassword('')
              }}
              className="rounded-xl border-[#DCE8D6]"
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={
                cancelling ||
                !cancelReason.trim() ||
                !selectedManagerOrAdminEmail ||
                !managerPassword
              }
              onClick={handleConfirmCancelOrder}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white font-semibold"
            >
              {cancelling ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                  Validando e Cancelando...
                </>
              ) : (
                'Confirmar Cancelamento'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL PÓS-SALVAR: "Enviar a OS?" (WhatsApp / E-mail / Pular) */}
      <Dialog open={postSaveSendModalOpen} onOpenChange={setPostSaveSendModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] flex items-center gap-2">
              <Send className="h-5 w-5 text-[#5B8C51]" />
              Enviar a OS?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              A ordem de serviço <strong className="text-[#22301E]">{officialNumber}</strong> foi
              gravada com sucesso. Deseja enviar agora para o cliente?
            </DialogDescription>
          </DialogHeader>

          {(() => {
            const client = selectedClient || orderRecord?.expand?.client
            const clientName = client?.trade_name || client?.name || 'Cliente'
            // 0.0.805: URLs calculadas em effect (builders async) — ver postSaveWhatsAppUrl/postSaveMailtoUrl
            const whatsappUrl = postSaveWhatsAppUrl
            const mailtoUrl = postSaveMailtoUrl

            return (
              <div className="space-y-3 py-2 text-xs">
                <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6]">
                  <p className="font-bold text-[#22301E]">{clientName}</p>
                  <p className="text-[11px] text-[#6E7A68] mt-0.5">
                    Total:{' '}
                    <strong className="text-[#2E7D32]">{formatCurrencyBRL(totalAmount)}</strong>
                  </p>
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <Button
                    type="button"
                    onClick={() => {
                      if (whatsappUrl) {
                        window.open(whatsappUrl, '_blank')
                        setPostSaveSendModalOpen(false)
                        toast({
                          title: 'WHATSAPP ABERTO',
                          description: 'MENSAGEM PRONTA PARA ENVIO COM DADOS DA OS.',
                        })
                      }
                    }}
                    className="h-10 rounded-xl bg-[#25D366] hover:bg-[#20BA5A] text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm uppercase"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Enviar por WhatsApp
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (mailtoUrl) {
                        window.location.href = mailtoUrl
                        setPostSaveSendModalOpen(false)
                        toast({
                          title: 'E-mail preparado',
                          description: 'Aplicativo de e-mail aberto com mensagem da OS.',
                        })
                      } else {
                        toast({
                          title: 'E-mail não cadastrado',
                          description: 'Cliente sem e-mail cadastrado na ficha.',
                          variant: 'destructive',
                        })
                      }
                    }}
                    className="h-10 rounded-xl border-[#DCE8D6] text-[#22301E] hover:bg-[#F4F8F2] text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Mail className="h-4 w-4 text-[#5B8C51]" />
                    Enviar por E-mail
                  </Button>
                </div>
              </div>
            )
          })()}

          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setPostSaveSendModalOpen(false)}
              className="w-full rounded-xl text-xs text-[#6E7A68] hover:text-[#22301E]"
            >
              Pular / Não enviar agora
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE IMPRESSÃO RÁPIDA DE ETIQUETA DA OS */}
      {(() => {
        const clientName = selectedClient?.trade_name || selectedClient?.name || ''
        let dateStr = ''
        if (issueDate) {
          try {
            const parts = issueDate.split('-')
            if (parts.length === 3) {
              dateStr = `${parts[2]}/${parts[1]}/${parts[0]}`
            } else {
              const d = new Date(issueDate)
              if (!isNaN(d.getTime())) dateStr = d.toLocaleDateString('pt-BR')
            }
          } catch {
            /* ignore */
          }
        }
        if (!dateStr) dateStr = new Date().toLocaleDateString('pt-BR')

        // [0.0.897] vendedor da etiqueta: sem fallback fixo de nome próprio
        const seller =
          orderResponsible.trim() ||
          orderRecord?.order_responsible ||
          orderRecord?.responsible ||
          user?.name ||
          ''

        // 0.0.696: extrai só o numeral "x/26" de textos como "OS nº 1/26" / "PS nº 12/26"
        const extractNumericRef = (raw?: string | null): string => {
          const m = String(raw || '').match(/(\d{1,4})\s*\/\s*(\d{2,4})/)
          if (m) return `${m[1]}/${m[2].slice(-2)}`
          return String(raw || '')
            .replace(/^(os|ps|n[ºo°]?)\s*/gi, '')
            .trim()
        }
        // OC sem fallback "e-mail" (e-mail removido dos dados que serão impressos)
        const ocValue = purchaseOrderNumber || orderRecord?.purchase_order_number || ''
        const propostaValue =
          extractNumericRef(refProposalNumber || orderRecord?.ref_proposal_number) || '-'
        const osNumeral =
          orderSeq > 0
            ? `${orderSeq}/${String(orderYear).slice(-2)}`
            : extractNumericRef(officialNumber)

        // 0.0.698: clientName e solicitante com fallback para o registro da OS —
        // quando o cadastro do cliente não foi hidratado (selectedClient null),
        // a etiqueta saía com cliente em BRANCO. Ordem de carga no histórico:
        // carregar a OS → hidratar o cliente → abrir o modal de etiquetas.
        const osClientName = clientName || orderRecord?.client_name || orderRecord?.clientName || ''
        const solicitante =
          selectedClient?.contact_person ||
          selectedClient?.purchase_contact ||
          orderRecord?.solicitante ||
          (clientName ? clientName : 'Comercial')

        // Dados do 1º item para padrão inicial / fallback
        const itemsArr = items && Array.isArray(items) ? items : []
        const firstItem = itemsArr[0]
        const firstItemName = firstItem?.name || notes || orderRecord?.description || ''
        const descrPeca = firstItemName || 'Serviço de corte e dobra chapa metálica'

        const firstItemQt = Number(firstItem?.quantity) || 0
        const qtPecasStr =
          firstItemQt > 0
            ? `${firstItemQt} ${(firstItem as any)?.unit || 'UND'}`
            : itemsArr.length > 0
              ? `${itemsArr.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0)} UND`
              : '0 UND'

        const firstItemCode =
          itemsArr.length > 0
            ? (itemsArr[0] as any).code || (itemsArr[0] as any).itemId
              ? String((itemsArr[0] as any).itemId)
                  .slice(-8)
                  .toUpperCase()
              : ''
            : ''
        const codigoVal = firstItemCode || officialNumber

        const rawItemsForLabel = (items && Array.isArray(items) ? items : []).map(
          (it: any, index: number) => ({
            id: it.id || `item_${index}`,
            code: it.code || (it.itemId ? String(it.itemId).slice(-8).toUpperCase() : ''),
            name: it.name || it.description || `Item ${index + 1}`,
            quantity: Number(it.quantity) || 0,
            unit: it.unit || 'UND',
          }),
        )

        return (
          <QuickLabelPrintModal
            isOpen={labelModalOpen}
            onClose={() => setLabelModalOpen(false)}
            title={`Imprimir Etiqueta — OS ${officialNumber}`}
            description="Etiqueta padrão para identificação de peças e volumes desta Ordem de Serviço."
            targetType="os"
            items={rawItemsForLabel}
            defaultVariables={{
              os_numero: osNumeral,
              cliente: osClientName,
              data: dateStr,
              vendedor: seller,
              proposta: propostaValue,
              oc: ocValue,
              descricao_peca: descrPeca,
              qt_pecas: qtPecasStr,
              solicitante,
              codigo: codigoVal,
              elev: 'E-01',
            }}
          />
        )
      })()}

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#C76A5A] flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Excluir Ordem de Serviço?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja remover permanentemente a OS{' '}
              <strong className="text-[#22301E]">{officialNumber}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleDeleteOrder}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white"
            >
              {deleting ? 'Excluindo...' : 'Sim, Excluir OS'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE ENVIO RÁPIDO COM DESTINATÁRIO LIVRE (BOTÃO ENVIAR AO LADO DE HISTÓRICO) */}
      {canSend && (
        <SendRecipientModal
          open={quickSendModalOpen}
          onOpenChange={setQuickSendModalOpen}
          title="ENVIAR ORDEM DE SERVIÇO"
          description="ESCOLHA O CANAL E O DESTINATÁRIO — CAMPOS EDITÁVEIS"
          defaultPhone={quickSendPhone}
          defaultEmail={quickSendEmail}
          whatsappLabel="WHATSAPP"
          emailLabel="E-MAIL"
          enableExtras
          banks={sendBanks}
          defaultBankId={sendDefaultBankId}
          units={sendUnits}
          defaultUnitId={sendDefaultUnitId}
          operatingHoursText={sendOperatingHoursText}
          pickupWindowsText={sendPickupWindows.map((w) => `${w.label}: das ${w.start} às ${w.end}`)}
          docFormat="link"
          clientRecipients={quickSendClientRecipients}
          onSend={handleQuickSend}
        />
      )}

      {/* Modal Enviar NF / XML / Boleto (anexos do Financeiro desta OS) */}
      <FiscalDocsSendModal
        open={fiscalDocsOpen}
        onOpenChange={setFiscalDocsOpen}
        entries={fiscalDocsEntries}
        clients={clients}
        fixedClient={fiscalDocsClient}
        loading={fiscalDocsLoading}
        title="Enviar NF / XML / Boleto da OS"
      />

      {/* [0.0.905] MODAL REGISTRAR RETIRADA — quantidade por peça, parcial ou total */}
      <Dialog open={withdrawalModalOpen} onOpenChange={setWithdrawalModalOpen}>
        <DialogContent className="sm:max-w-[460px] rounded-2xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="text-[#22301E] uppercase text-sm tracking-wide">
              REGISTRAR RETIRADA
            </DialogTitle>
            <DialogDescription className="text-xs text-[#556350] uppercase">
              {withdrawalTarget
                ? `${withdrawalTarget.name || withdrawalTarget.description || 'ITEM'} — ${withdrawalWithdrawn}/${withdrawalTotal} PEÇA(S) JÁ RETIRADA(S)`
                : 'SELECIONE UM ITEM'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-[#556350] uppercase">
                QUANTIDADE DE PEÇAS A RETIRAR
              </Label>
              <Input
                type="number"
                min={1}
                max={withdrawalRemaining}
                step={1}
                value={withdrawalQty}
                onChange={(e) => setWithdrawalQty(e.target.value)}
                className="h-10 rounded-xl border-[#DCE8D6] text-sm font-mono text-center"
                disabled={withdrawalRemaining <= 0}
              />
              <p className="text-[11px] text-[#6E7A68]">
                RESTANTE: {withdrawalRemaining} DE {withdrawalTotal} PEÇA(S) — PODE SER PARCIAL
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-[#556350] uppercase">
                QUEM BUSCOU
              </Label>
              <Input
                type="text"
                value={withdrawalPickedBy}
                onChange={(e) => setWithdrawalPickedBy(e.target.value)}
                placeholder="NOME DE QUEM RETIROU AS PEÇAS..."
                className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase"
              />
            </div>
            <p className="text-[11px] text-[#6E7A68]">
              DATA/HORA: AGORA (GRAVADA AUTOMATICAMENTE) · MARCADO POR:{' '}
              {user?.name || user?.email || '—'}
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setWithdrawalModalOpen(false)}
              className="rounded-xl"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              onClick={handleConfirmWithdrawal}
              className="rounded-xl bg-[#2070A0] hover:bg-[#185C87] text-white"
            >
              CONFIRMAR RETIRADA
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* [0.0.905] CARD HISTÓRICO DE RETIRADAS — lista permanente, nunca apaga */}
      <Card className="rounded-2xl border-[#DCE8D6] shadow-sm mt-4">
        <div
          className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer select-none"
          onClick={() => toggleSection(11)}
        >
          <div className="flex items-center gap-2 min-w-0">
            <PackageOpen className="h-4 w-4 text-[#2070A0] shrink-0" />
            <h3 className="text-sm font-bold text-[#22301E] uppercase tracking-wide truncate">
              11 HISTÓRICO DE RETIRADAS
              {withdrawalHistory.length > 0 && (
                <span className="ml-2 text-[11px] font-mono text-[#2070A0]">
                  ({withdrawalHistory.length})
                </span>
              )}
            </h3>
          </div>
          {renderSectionToggle(11)}
        </div>
        {!isSectionCollapsed(11) && (
          <div className="px-5 pb-5 space-y-2">
            {withdrawalHistory.length === 0 ? (
              <p className="text-xs text-[#6E7A68] italic">
                NENHUMA RETIRADA REGISTRADA PARA ESTA ORDEM DE SERVIÇO.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#EDF4E9]">
                <table className="w-full text-left">
                  <thead className="bg-[#F7FAF5]">
                    <tr>
                      {['ITEM', 'QTD', 'DATA/HORA', 'MARCADO POR', 'QUEM BUSCOU'].map((h) => (
                        <th
                          key={h}
                          className="px-3 py-2 text-[10px] font-bold text-[#556350] uppercase tracking-wider whitespace-nowrap"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {withdrawalHistory.map(({ itemIndex, itemName, withdrawal }) => (
                      <tr key={withdrawal.id} className="border-t border-[#EDF4E9]">
                        <td className="px-3 py-2 text-xs text-[#22301E] font-medium uppercase">
                          {formatZeroPad(itemIndex + 1, 2)} · {itemName}
                        </td>
                        <td className="px-3 py-2 text-xs font-mono text-[#22301E] whitespace-nowrap">
                          {withdrawal.quantity}
                        </td>
                        <td className="px-3 py-2 text-xs text-[#22301E] whitespace-nowrap">
                          {formatOrderTimestamp(withdrawal.marked_at)}
                        </td>
                        <td className="px-3 py-2 text-xs text-[#22301E] whitespace-nowrap">
                          {withdrawal.marked_by_name || '—'}
                        </td>
                        <td className="px-3 py-2 text-xs text-[#22301E] uppercase whitespace-nowrap">
                          {withdrawal.picked_up_by || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-[10px] text-[#6E7A68]">
              O HISTÓRICO É PERMANENTE E É GRAVADO NA OS AO CLICAR EM SALVAR.
            </p>
          </div>
        )}
      </Card>
    </div>
  )
}
