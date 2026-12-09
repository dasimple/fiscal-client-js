import BigNumber from 'bignumber.js';
import { FiscalClient } from './client';
import { FiscalError } from './errors';
import {
  type FiscalReceipt,
  type FiscalReceiptPriceChange,
  type OutputType,
  PriceChangeType,
  type RangeType,
  ReportType,
  SendType,
  ServiceReceiptType,
} from './types';

/** Own copy of BigNumber, so `BigNumber.config()` in the application doesn't affect our rounding. */
const FiscalNumber = BigNumber.clone({
  ROUNDING_MODE: BigNumber.ROUND_HALF_UP,
});

export class FiscalTradeClient extends FiscalClient {
  // Messages of FiscalError, used to detect specific failures.
  static readonly EmptyListError = 'Lista este nula';
  static readonly ReportNotCreatedError = 'Is Not Find Report Z';
  static readonly CustomIdNotFoundError = 'Is not find eGUID';

  // #region Goods

  getGoods(includeImages = false) {
    return this.extractList('getlistofgoods', {
      withimage: includeImages,
    });
  }

  // #endregion

  // #region Fiscal receipts

  addFiscalReceipt(payload: FiscalReceipt) {
    return this.callWithToken('addFiscalReceipt', {
      ...payload,
      activities: payload.activities.map((activity) => {
        const total = activity.total ?? calculateTotal(activity.amount, activity.price);
        return {
          ...activity,
          total,
          others: activity.others && completePriceChange(activity.others, total),
        };
      }),
    });
  }

  getFiscalReceipts() {
    return this.extractList('listFiscalReceipt');
  }

  getFiscalReceiptsBy(type: RangeType, startValue: string, endValue: string) {
    return this.extractList('listbyperiodFiscalReceipt', {
      type,
      beginvalue: startValue,
      endvalue: endValue,
    });
  }

  getFiscalReceiptByCustomId(id: string) {
    return this.getItemByCustomId('requestbyeguidFiscalReceipt', id);
  }

  getFiscalReceiptContent(guid: string) {
    return this.getItemContent('gettxtFiscalReceipt', guid);
  }

  /** Returns the file as base64. */
  outputFiscalReceipt(guid: string, type: OutputType) {
    return this.outputItem('printFiscalReceipt', guid, type);
  }

  sendFiscalReceipt(guid: string, type: SendType, recipient: string) {
    return this.sendItem('sendFiscalReceipt', guid, type, recipient);
  }

  // #endregion

  // #region Fiscal reports

  addFiscalReport(type: RangeType, startValue: string, endValue: string, comment = '') {
    return this.callWithToken('addFiscalReport', {
      type,
      beginvalue: startValue,
      endvalue: endValue,
      comment,
    });
  }

  getFiscalReports() {
    return this.extractList('listFiscalReport');
  }

  /** Returns the file as base64. */
  outputFiscalReport(guid: string, type: OutputType) {
    return this.outputItem('printFiscalReport', guid, type);
  }

  sendFiscalReport(guid: string, recipient: string) {
    return this.sendItem('sendFiscalReport', guid, SendType.Email, recipient);
  }

  // #endregion

  // #region Reports

  addReport(type: ReportType,notes = '', comment = '') {
    return this.callWithToken('addReport', {
      type,
      notes,
      comment,
    });
  }

  addXReport(notes = '', comment = '') {
    return this.addReport(ReportType.X, notes, comment);
  }

  addZReport(notes = '', comment = '') {
    return this.addReport(ReportType.Z, notes, comment);
  }

  getReports() {
    return this.extractList('listReport');
  }

  getReportsBy(type: RangeType, startValue: string, endValue: string) {
    return this.extractList('listbyperiodReport', {
      type,
      beginvalue: startValue,
      endvalue: endValue,
    });
  }

  getReportByCustomId(id: string) {
    return this.getItemByCustomId('requestbyeguidReport', id);
  }

  getReportContent(guid: string) {
    return this.getItemContent('gettxtReport', guid);
  }

  /** Returns the file as base64. */
  outputReport(guid: string, type: OutputType) {
    return this.outputItem('printReport', guid, type);
  }

  sendReport(guid: string, recipient: string) {
    return this.sendItem('sendReport', guid, SendType.Email, recipient);
  }

  // #endregion

  // #region Service receipts

  addServiceReceipt(type: ServiceReceiptType, total: number, comment = '') {
    return this.callWithToken('addServiceReceipt', {
      type,
      total,
      comment,
    });
  }

  addPayInServiceReceipt(total: number, comment = '') {
    return this.addServiceReceipt(ServiceReceiptType.PayIn, total, comment);
  }

  addPayOutServiceReceipt(total: number, comment = '') {
    return this.addServiceReceipt(ServiceReceiptType.PayOut, total, comment);
  }

  getServiceReceipts() {
    return this.extractList('listServiceReceipt');
  }

  getServiceReceiptsBy(type: RangeType, startValue: string, endValue: string) {
    return this.extractList('listbyperiodServiceReceipt', {
      type,
      beginvalue: startValue,
      endvalue: endValue,
    });
  }

  getServiceReceiptByCustomId(id: string) {
    return this.getItemByCustomId('requestbyeguidServiceReceipt', id);
  }

  getServiceReceiptContent(guid: string) {
    return this.getItemContent('gettxtServiceReceipt', guid);
  }

  /** Returns the file as base64. */
  outputServiceReceipt(guid: string, type: OutputType) {
    return this.outputItem('printServiceReceipt', guid, type);
  }

  sendServiceReceipt(guid: string, recipient: string) {
    return this.sendItem('sendServiceReceipt', guid, SendType.Email, recipient);
  }

  // #endregion

  // #region QR sales

  /** `json` is sent as a JSON string; an object is stringified first. */
  createQrDraft(json: string | object) {
    const value = typeof json === 'string' ? json : JSON.stringify(json);
    return this.callWithToken('postjsonforqrsales', { json: value });
  }

  // #endregion

  private async extractList(action: string, payload?: any) {
    try {
      const result: { list?: unknown } | null = await this.callWithToken(action, payload);
      if (!result || !Array.isArray(result.list)) {
        throw new Error(`Response to "${action}" did not contain a list`);
      }
      return result.list;
    } catch (error) {
      if (error instanceof FiscalError && error.message === FiscalTradeClient.EmptyListError) {
        return [];
      }
      throw error;
    }
  }

  private getItemByCustomId(action: string, id: string) {
    return this.callWithToken(action, { eguid: id });
  }

  private getItemContent(action: string, guid: string) {
    return this.callWithToken(action, { guid });
  }

  private async outputItem(action: string, guid: string, type: OutputType) {
    const result: { filebase64?: unknown } | null = await this.callWithToken(action, { guid, type });
    if (!result || typeof result.filebase64 !== 'string') {
      throw new Error(`Response to "${action}" did not contain filebase64`);
    }
    return result.filebase64;
  }

  private async sendItem(action: string, guid: string, type: string, recipient: string) {
    try {
      await this.callWithToken(action, { guid, type, recipient });
      return true;
    } catch {
      return false;
    }
  }
}

/** Amount (3 decimals) × price (2 decimals), rounded half up to 2 decimals. */
function calculateTotal(amount: number, price: number) {
  const roundedAmount = new FiscalNumber(amount).decimalPlaces(3);
  const roundedPrice = new FiscalNumber(price).decimalPlaces(2);
  return roundedAmount.multipliedBy(roundedPrice).decimalPlaces(2).toNumber();
}

/** Calculate the missing `percent` or `rate` of a discount from the line total; both are 0 when neither is passed. */
function completePriceChange(priceChange: FiscalReceiptPriceChange, total: number): FiscalReceiptPriceChange {
  const { type, percent, rate } = priceChange;

  // Only discounts are supported for now.
  if (type !== PriceChangeType.Discount) {
    return priceChange;
  }
  if (typeof percent === 'number' && typeof rate === 'number') {
    return priceChange;
  }
  if (typeof percent === 'number') {
    return {
      ...priceChange,
      rate: new FiscalNumber(total).multipliedBy(percent).dividedBy(100).decimalPlaces(2).toNumber(),
    };
  }
  if (typeof rate === 'number') {
    return {
      ...priceChange,
      // A zero total would mean dividing by zero.
      percent: total === 0 ? 0 : new FiscalNumber(rate).multipliedBy(100).dividedBy(total).decimalPlaces(2).toNumber(),
    };
  }
  return {
    ...priceChange,
    percent: 0,
    rate: 0,
  };
}
