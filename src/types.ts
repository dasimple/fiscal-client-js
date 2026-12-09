/** `type` values for {@link FiscalTradeClient.addReport}. */
export enum ReportType {
  Z = '1',
  X = '2',
}

/** `type` values for {@link FiscalTradeClient.addServiceReceipt}. */
export enum ServiceReceiptType {
  PayIn = '1',
  PayOut = '2',
}

/** `type` values for the `get*By` methods and {@link FiscalTradeClient.addFiscalReport}. */
export enum RangeType {
  ByPeriod = '1',
  ByZNumbers = '2',
}

/** `type` values for the `output*` methods. */
export enum OutputType {
  HTML = 'html',
  PDF = 'pdf',
  MicrosoftWord = 'docx',
  MicrosoftExcel = 'xlsx',
}

/** `type` values for {@link FiscalTradeClient.sendFiscalReceipt}. */
export enum SendType {
  Email = '1',
  Sms = '2',
}

/** `type` values for {@link FiscalReceiptPriceChange}. */
export enum PriceChangeType {
  // Markup = '11',
  Discount = '12',
}

export interface FiscalReceipt {
  activities: FiscalReceiptActivity[];
  additionals?: FiscalReceiptAdditional;
  comment?: string;
  /** Payment type → amount. */
  payments: Record<string, number>;
  /** Your own id for the receipt. */
  eguid?: string;
  /** Ask the server to reject a duplicate `eguid`. */
  check?: boolean;
  /** Return the receipt content in the response. */
  gettxt?: boolean;
}

export interface FiscalReceiptActivity {
  /** Goods id. */
  guid: string;
  price: number;
  amount: number;
  /** Line total. Calculated as `amount` × `price` when omitted. */
  total?: number;
  vat?: string;
  /** Line description. */
  content?: string;
  /** Discount or markup. */
  others?: FiscalReceiptPriceChange;
}

export interface FiscalReceiptPriceChange {
  type: PriceChangeType;
  /** Discount in percent, e.g. `10` for 10%. Calculated from `rate` when omitted. */
  percent?: number;
  /** Discount amount for the whole line. Calculated from `percent` when omitted. */
  rate?: number;
}

export interface FiscalReceiptAdditional {
  email?: string;
  /** Phone number. */
  mobile?: string;
  notes?: string;
}
