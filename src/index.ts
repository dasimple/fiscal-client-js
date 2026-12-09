export { FiscalClient } from './client';
export type {
  FiscalAuthenticationOptions,
  FiscalConnectionOptions,
  FiscalSession,
  FiscalSessionEquipment,
  FiscalPayment,
  FiscalSessionTerminal,
} from './client';
export { FiscalTradeClient } from './trade-client';
export { FiscalError } from './errors';
export { OutputType, PriceChangeType, RangeType, ReportType, SendType, ServiceReceiptType } from './types';
export type {
  FiscalReceipt,
  FiscalReceiptActivity,
  FiscalReceiptAdditional,
  FiscalReceiptPriceChange,
} from './types';
