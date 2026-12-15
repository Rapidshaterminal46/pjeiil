// free signals: https://194-242-56-10.sslip.io/m/gh
export type ApiErrorCode =
  | 'network_error'
  | 'timeout'
  | 'bad_request'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  | 'server_error'
  | 'unknown';

export interface ApiError {
  readonly code: ApiErrorCode;
  readonly status?: number;
  readonly message: string;
}

const codeForStatus = (status: number): ApiErrorCode => {
  if (status === 400 || status === 422) return 'bad_request';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'server_error';
  return 'unknown';
};

export class ApiRequestError extends Error implements ApiError {
  public readonly code: ApiErrorCode;
  public readonly status?: number;

  public constructor(error: ApiError) {
    super(error.message);
    this.name = 'ApiRequestError';
    this.code = error.code;
    if (error.status !== undefined) this.status = error.status;
  }
}

export const createHttpError = (status: number, message: string): ApiRequestError =>
  new ApiRequestError({ code: codeForStatus(status), status, message });
