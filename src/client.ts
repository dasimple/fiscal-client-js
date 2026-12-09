import { FiscalError } from './errors';

/** Data returned by `authenticateuser`. */
export interface FiscalSession {
  user: string;
  uiduser: string;
  token: string;
  clientid: string;
  /** Date and time without a time zone, e.g. `2026-09-19T21:40:34`. */
  expires: string;
  equipment: FiscalSessionEquipment;
  terminal: FiscalSessionTerminal;
  /** Permission name → whether the user has it, e.g. `fiscalreceipt`, `reportzx`, `discount`. */
  access: Record<string, boolean>;
  payments: FiscalPayment[];
}

export interface FiscalSessionEquipment {
  name: string;
  id: string;
  number: string;
  address: string;
  point: string;
  organization: string;
  idno: string;
}

export interface FiscalSessionTerminal {
  mia: boolean;
  isterminal: boolean;
  [key: string]: any;
}

export interface FiscalPayment {
  name: string;
  description: string;
}

export interface FiscalConnectionOptions {
  /** Base URL of the service, e.g. `https://host:port/fisctradeapp/`. A trailing slash is ignored. */
  url: string;
  /** HTTP Basic auth, sent only when both username and password are set. */
  httpUsername?: string;
  httpPassword?: string;
  /** Request timeout in milliseconds. Default 300 seconds. */
  timeout?: number;
}

export interface FiscalAuthenticationOptions {
  username: string;
  password: string;
  clientId: string;
  notes?: string;
  /** How many times to re-authenticate and retry when the session token is rejected. Minimum and default 1. */
  retries?: number;
}

const ENDPOINT = '/hs/forrequest/postrequest/';
const SUCCESS_CODE = '99';
const DEFAULT_TIMEOUT_MS = 300_000;
const DEFAULT_HEADERS = {
  'Content-Type': 'application/json',
  Accept: 'application/json',
};

/** Payload of `authenticateuser`. */
interface AuthenticatePayload {
  username: string;
  password: string;
  clientid: string;
  otherinfo: string;
}

type SuccessResponse = { return: typeof SUCCESS_CODE; data: any };
type ErrorResponse = { return: string; message: string };

export class FiscalClient {
  // Messages of FiscalError, used to detect specific failures.
  static readonly NotFoundUserError = 'Is Not Find User';
  static readonly NoAccessError = 'Is Not User Acces';

  private url: string | null = null;
  private headers: Record<string, string> = { ...DEFAULT_HEADERS };
  private timeout = DEFAULT_TIMEOUT_MS;

  private authenticationPayload: AuthenticatePayload | null = null;
  private authenticationRetries = 1;

  private session: FiscalSession | null = null;
  private sessionPromise: Promise<FiscalSession> | null = null;

  constructor(options: FiscalConnectionOptions & FiscalAuthenticationOptions) {
    this.setConnection(options);
    this.setAuthentication(options);
  }

  /** Replace all connection settings; omitted options go back to their defaults. The session is kept. */
  setConnection(options: FiscalConnectionOptions) {
    const baseUrl = options.url.endsWith('/') ? options.url.slice(0, -1) : options.url;
    this.url = baseUrl + ENDPOINT;

    this.headers = {
      ...DEFAULT_HEADERS,
    };
    if (options.httpUsername && options.httpPassword) {
      this.headers.Authorization = 'Basic ' + encodeBase64(`${options.httpUsername}:${options.httpPassword}`);
    }

    this.timeout = options.timeout ?? DEFAULT_TIMEOUT_MS;
  }

  /** Replace the credentials and reset the session; the next call authenticates with the new ones. */
  setAuthentication(options: FiscalAuthenticationOptions) {
    this.authenticationPayload = {
      username: options.username,
      password: options.password,
      clientid: options.clientId,
      otherinfo: options.notes ?? '',
    };
    this.authenticationRetries = Math.max(1, Math.floor(options.retries ?? 1));
    this.resetSession();
  }

  /** Forget the current session; the next call authenticates again. */
  resetSession() {
    this.session = null;
    this.sessionPromise = null;
  }

  /** Return the current session, authenticating first if needed (or always, when `recreate` is true). */
  async getSession(recreate = false) {
    if (recreate) {
      this.resetSession();
    }
    return this.ensureSession();
  }

  /** Call any action with the session token added to the payload. */
  execute(action: string, payload?: any) {
    return this.callWithToken(action, payload);
  }

  protected async call(action: string, payload: Record<string, any>): Promise<any> {
    if (this.url === null) {
      throw new Error('Connection is not set: call setConnection() first');
    }

    const response = await fetch(this.url, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify({ url: action, data_url: payload }),
      signal: AbortSignal.timeout(this.timeout),
    });
    const body = await response.text();

    if (!response.ok) {
      if (response.status === 500) {
        throw new Error(`Server error: ${body}`);
      }
      throw new Error(`Received unsuccessful HTTP status code ${response.status}`);
    }

    let json: unknown;
    try {
      json = JSON.parse(body);
      if (json === null || typeof json !== 'object') {
        throw new Error('Expected a JSON object');
      }
    } catch (error) {
      throw new Error('Invalid JSON received', { cause: error });
    }

    const result = json as SuccessResponse | ErrorResponse;
    if (isSuccess(result)) {
      return result.data;
    }
    throw new FiscalError(result.return, result.message);
  }

  protected async callWithToken(action: string, payload?: Record<string, any>, retries: number = this.authenticationRetries): Promise<any> {
    const session = await this.ensureSession();
    try {
      return await this.call(action, {
        ...payload,
        token: session.token,
      });
    } catch (error) {
      if (error instanceof FiscalError && error.message === FiscalClient.NotFoundUserError && retries > 0) {
        // Another call may already have replaced the rejected session; only drop it if it is still current.
        if (this.session === session) {
          this.resetSession();
        }
        return this.callWithToken(action, payload, retries - 1);
      }
      throw error;
    }
  }

  /** Authenticate once; concurrent callers share the same in-flight request. */
  private ensureSession() {
    if (this.session) {
      return Promise.resolve(this.session);
    }
    if (!this.sessionPromise) {
      if (this.authenticationPayload === null) {
        throw new Error('Authentication is not set: call setAuthentication() first');
      }

      const promise: Promise<FiscalSession> = this.call('authenticateuser', this.authenticationPayload).then(
        (session: FiscalSession) => {
          if (typeof session.token !== 'string' || session.token === '') {
            throw new Error('Authentication response did not contain a token');
          }
          if (this.sessionPromise === promise) {
            this.session = session;
            this.sessionPromise = null;
          }
          return session;
        },
      );
      promise.catch(() => {
        if (this.sessionPromise === promise) {
          this.sessionPromise = null;
        }
      });
      this.sessionPromise = promise;
    }
    return this.sessionPromise;
  }
}

function isSuccess(response: SuccessResponse | ErrorResponse): response is SuccessResponse {
  return response.return === SUCCESS_CODE;
}

function encodeBase64(value: string) {
  let binary = '';
  for (const byte of new TextEncoder().encode(value)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}
