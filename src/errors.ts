/** The server processed the request and returned an error code (anything other than "99"). */
export class FiscalError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'FiscalError';
    this.code = code;
  }
}
