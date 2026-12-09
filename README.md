# @dixatrix/fiscal-client

TypeScript/JavaScript client for the Dixatrix Fiscal API. Its only runtime dependency is `bignumber.js`.

## Installation

```sh
npm install @dixatrix/fiscal-client
```

Requires Node 18 or later, or a modern browser. The package supports ES modules, CommonJS and browsers, and includes TypeScript types.

**ES modules**, also for bundlers such as Vite, webpack or Angular:

```js
import { FiscalTradeClient } from '@dixatrix/fiscal-client';
```

**CommonJS**:

```js
const { FiscalTradeClient } = require('@dixatrix/fiscal-client');
```

**Browser**, without a bundler. Load `bignumber.js` first; the library is then available as the global `DixatrixFiscal`:

```html
<script src="https://unpkg.com/bignumber.js@11/dist/bignumber.js"></script>
<script src="https://unpkg.com/@dixatrix/fiscal-client/dist/fiscal-client.browser.js"></script>
<script>
  const { FiscalTradeClient } = DixatrixFiscal;
</script>
```

> **Note:** in a browser, the Fiscal server must allow requests from your site (CORS), and credentials in the page are visible to its visitors.

## Usage

### 1. Create the client

```ts
import { FiscalTradeClient } from '@dixatrix/fiscal-client';

const client = new FiscalTradeClient({
  url: 'https://your-host:6463/fisctrade',
  httpUsername: 'zsh', // optional HTTP Basic auth, provided by authority
  httpPassword: 'rc',
  username: 'Operator ##', // provided by authority
  password: 'provided by authority',
  clientId: 'provided by authority',
  notes: 'Test POS',
  timeout: 300_000, // milliseconds, default
  retries: 1, // re-auth attempts when the token is rejected; minimum and default 1
});
```

> **Important:** create the client once and reuse it across the entire application, for example one instance per operator. Every new instance authenticates again on its first call, which is slow and can get you banned by the server.

The client authenticates on the first call and keeps the session. If the server rejects the token (`Is Not Find User`), it authenticates again and retries, up to `retries` times. Concurrent calls share a single authentication request.

To change the settings later, reconfigure the same instance instead of creating a new one:

```ts
// Replaces all connection settings and keeps the session
client.setConnection({ url: 'https://new-host:6463/fisctrade', httpUsername: '...', httpPassword: '...' });

// Replaces the credentials; the next call authenticates with them
client.setAuthentication({ username: '...', password: '...', clientId: '...' });
```

### 2. Get the goods

Get the available products and services (the nomenclature). You need their `guid` to create receipts.

```ts
const goods = await client.getGoods(); // getGoods(true) includes images
```

### 3. Start the day with an X report

Recommended at the beginning of each day.

```ts
await client.addXReport();
```

### 4. End the day with a Z report

Required at the end of each day. Without it, you can't continue creating receipts (see step 6).

```ts
await client.addZReport();
```

### 5. Create fiscal receipts during the day

This is what you will do most of the time.

```ts
const receipt = await client.addFiscalReceipt({
  activities: [{ guid: 'goods-guid', price: 10, amount: 2 }], // total is calculated when omitted
  payments: { cash: 5, card: 15 },
  eguid: 'my-order-123', // optional, your own id
  check: true, // optional, reject a duplicate eguid
});
```

> **Note:** it's better to let the library calculate `total` and the discount. It uses decimal arithmetic and rounds to 2 decimals, which avoids JavaScript errors such as `1.005 * 100 = 100.49999999999999`. Leave out `total`, and for a discount pass only `percent` or only `rate` (the discount amount for the whole line). The other one is calculated.

```ts
import { PriceChangeType } from '@dixatrix/fiscal-client';

const activity = {
  guid: 'goods-guid',
  price: 10,
  amount: 2,
  others: { type: PriceChangeType.Discount, percent: 10 }, // rate is calculated: 2
};
```

The keys of `payments` are payment types, such as `cash`, `card` or `qrmia`. The session lists the ones available to you:

```ts
const { payments } = await client.getSession();
```

Then use the receipt in any of these ways:

```ts
import { OutputType, SendType } from '@dixatrix/fiscal-client';

// Show or download it: HTML, PDF, MicrosoftWord or MicrosoftExcel, returned as base64
const pdfBase64 = await client.outputFiscalReceipt(receipt.guid, OutputType.PDF);

// Get its content, for example for a thermal printer (see the example below)
// (or pass gettxt: true to addFiscalReceipt to get it in the same response)
const content = await client.getFiscalReceiptContent(receipt.guid);

// Show this URL as a QR code
const qrCodeUrl = receipt.mev;

// Send it to the customer; returns true or false
await client.sendFiscalReceipt(receipt.guid, SendType.Email, 'customer@example.com');
await client.sendFiscalReceipt(receipt.guid, SendType.Sms, '37360000000'); // country code, without "+"
```

#### Receipt content

`getFiscalReceiptContent` returns the receipt split into sections, so you can print it in your own layout. Quantities and amounts are already formatted as strings.

```ts
const content = await client.getFiscalReceiptContent(receipt.guid);

for (const item of content.Table) {
  console.log(item.Content, `${item.Quantity} x ${item.Price} = ${item.Total}`);
  if (item.Other.Type) {
    console.log(item.Other.Type, item.Other.Percent, item.Other.Sum); // discount
  }
}
for (const line of content.Total) {
  console.log(line.Text, line.Summ);
}
console.log(content.DataBon.QRCode); // URL to print as a QR code
```

<details>
<summary>Example response</summary>

```json
{
  "Header": {
    "NameOfOrganizations": "COMPANY SRL",
    "IDNOOfOrganizations": "1000000000000",
    "AdressOfOrganizations": "mun. Chisinau, str. Exemplu 1",
    "RegistrationNumber": "AB0000000000"
  },
  "Table": [
    {
      "Content": "Prima pozitie",
      "Quantity": "1.000",
      "Price": "25.00",
      "RateVAT": "A",
      "Total": "25.00",
      "Other": { "Type": "REDUCERE", "Percent": "5.00%", "Sum": "1.25" }
    },
    {
      "Content": "A doua pozitie",
      "Quantity": "3.000",
      "Price": "25.00",
      "RateVAT": "A",
      "Total": "75.00",
      "Other": { "Type": "", "Percent": "", "Sum": "" }
    }
  ],
  "RatesVAT": [
    { "Text": "BRUT A = 20.00%", "Summ": "98.75" },
    { "Text": "TVA A = 20.00%", "Summ": "16.46" }
  ],
  "AllowancesDiscounts": [],
  "Total": [
    { "Text": "TOTAL", "Summ": "98.75", "Obligatory": true },
    { "Text": "SUMA ÎNMÂNATĂ", "Summ": "15.00", "Obligatory": false },
    { "Text": "NUMERAR", "Summ": "15.00", "Obligatory": true },
    { "Text": "CARD", "Summ": "33.75", "Obligatory": true },
    { "Text": "Avans", "Summ": "50.00", "Obligatory": true },
    { "Text": "REST", "Summ": "0.00", "Obligatory": false }
  ],
  "Other": [
    { "Text": "# CASIERIA: Casieria #02", "Obligatory": true },
    { "Text": "# Nr. doc. 0000-0001", "Obligatory": false },
    { "Text": "# ***DETALII PLATA CARD***", "Obligatory": true },
    { "Text": "# CARD: 000000******0000 APN: VISA DEBIT Contactless", "Obligatory": true },
    { "Text": "# RASPUNS: 000 STATUS: APROBAT", "Obligatory": true },
    { "Text": "# Powered by DIXATRIX SRL", "Obligatory": true }
  ],
  "Footer": [
    { "Text": "V A   M U L T U M I M !", "Obligatory": false },
    { "Text": "2 ARTICOLE", "Obligatory": true }
  ],
  "DataBon": {
    "Date": "02.03.2025",
    "Time": "20:57:54",
    "Id": "0000000001",
    "Number": "0003",
    "NumberZ": "0383",
    "FactoryNumber": "DX00000000",
    "CodeOperator": "Nr.0005",
    "RegistrationNumber": "AB0000000000",
    "QRCode": "http://mev-pre.sfs.md/receipt-verifier/AB0000000000/98.75/1/2025-03-02",
    "ID_MEV": "00000000-0000-0000-0000-000000000000",
    "Date_MEV": "2025-03-02T20:57:57"
  }
}
```

</details>

### 6. Handle a missing Z report

If the Z report wasn't created for some reason, `addFiscalReceipt` throws a `FiscalError` with the message `Is Not Find Report Z`. The client doesn't create the report for you. It's your responsibility to create it, and then you can continue creating receipts.

```ts
import { FiscalError, FiscalTradeClient } from '@dixatrix/fiscal-client';

try {
  await client.addFiscalReceipt(payload);
} catch (error) {
  if (error instanceof FiscalError && error.message === FiscalTradeClient.ReportNotCreatedError) {
    await client.addZReport();
    await client.addFiscalReceipt(payload);
  } else {
    throw error;
  }
}
```

### 7. Service receipts (optional)

Create a service receipt when cash is added to or taken out of the register without a sale.

```ts
await client.addPayInServiceReceipt(500, 'Opening cash');
await client.addPayOutServiceReceipt(200, 'Cash collection');
```

### 8. Fiscal reports (optional)

Fiscal reports are created with `addFiscalReport`. Contact your provider for more information and use cases.

### Output, print and send other documents

Reports (X and Z), service receipts and fiscal reports can also be output, printed and sent, like fiscal receipts in step 5. They can be sent only by email, and fiscal reports have no content to print.

| Document | Output as base64 | Content to print | Send by email |
|---|---|---|---|
| Report (X, Z) | `outputReport` | `getReportContent` | `sendReport` |
| Service receipt | `outputServiceReceipt` | `getServiceReceiptContent` | `sendServiceReceipt` |
| Fiscal report | `outputFiscalReport` | Not available | `sendFiscalReport` |

```ts
const report = await client.addZReport();

const pdfBase64 = await client.outputReport(report.guid, OutputType.PDF);
const content = await client.getReportContent(report.guid);
const sent = await client.sendReport(report.guid, 'accountant@example.com'); // true or false
```

## API

All methods are async. List methods return an array, `output*` a base64 string and `send*` a boolean. The other methods return the server's `data` object. Server data is typed as `any`.

| Area | Methods |
|---|---|
| Generic | `execute(action, payload?)`, `getSession(recreate?)`, `resetSession()`, `setConnection(options)`, `setAuthentication(options)` |
| Goods | `getGoods(includeImages?)` |
| Fiscal receipts | `addFiscalReceipt(payload)`, `getFiscalReceipts()`, `getFiscalReceiptsBy(type, start, end)`, `getFiscalReceiptByCustomId(eguid)`, `getFiscalReceiptContent(guid)`, `outputFiscalReceipt(guid, type)`, `sendFiscalReceipt(guid, type, recipient)` |
| Fiscal reports | `addFiscalReport(type, start, end, comment?)`, `getFiscalReports()`, `outputFiscalReport(guid, type)`, `sendFiscalReport(guid, recipient)` |
| Reports | `addReport(type, notes?, comment?)`, `addXReport(...)`, `addZReport(...)`, `getReports()`, `getReportsBy(...)`, `getReportByCustomId(eguid)`, `getReportContent(guid)`, `outputReport(guid, type)`, `sendReport(guid, recipient)` |
| Service receipts | `addServiceReceipt(type, total, comment?)`, `addPayInServiceReceipt(total, comment?)`, `addPayOutServiceReceipt(total, comment?)`, `getServiceReceipts()`, `getServiceReceiptsBy(...)`, `getServiceReceiptByCustomId(eguid)`, `getServiceReceiptContent(guid)`, `outputServiceReceipt(guid, type)`, `sendServiceReceipt(guid, recipient)` |
| QR sales | `createQrDraft(json)` |

Enums: `ReportType` (`Z`, `X`), `ServiceReceiptType` (`PayIn`, `PayOut`), `RangeType` (`ByPeriod`, `ByZNumbers`), `OutputType` (`HTML`, `PDF`, `MicrosoftWord`, `MicrosoftExcel`), `SendType` (`Email`, `Sms`), `PriceChangeType` (`Discount`). 

Known `FiscalError` messages are static members of `FiscalTradeClient`: `NotFoundUserError`, `NoAccessError`, `EmptyListError`, `ReportNotCreatedError`, `CustomIdNotFoundError`. The first two are also on `FiscalClient`.

## Errors

- `FiscalError`: the server returned an error code. It has `code` and `message`.
- A plain `Error`: the server answered with a non-2xx HTTP status or invalid JSON.
- Network failures and timeouts are thrown as `fetch` raises them: a `TypeError` (in Node, the reason is in `error.cause`) or a `DOMException` named `TimeoutError`.
- `output*` methods throw on failure. `send*` methods return `false` on any failure.
- List methods return `[]` when the server reports an empty list.

## Development

```sh
npm install
npm test
npm run build   # dist/ with ESM, CJS and .d.ts
```
