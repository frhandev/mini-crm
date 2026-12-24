export type ApiErrorStatus = 400 | 401 | 403 | 404 | 409 | 412 | 428 | 500;

export class ApiError extends Error {
  readonly status: ApiErrorStatus;

  constructor(status: ApiErrorStatus, message: string) {
    super(message);

    this.name = 'ApiError';
    this.status = status;
  }
}
