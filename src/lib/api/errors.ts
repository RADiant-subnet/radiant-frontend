export class ApiError extends Error {
  readonly status: number;
  readonly path: string;
  readonly detail: unknown;

  constructor(args: {
    status: number;
    path: string;
    detail?: unknown;
    message?: string;
  }) {
    super(
      args.message ??
        `API ${args.status} for ${args.path}${
          typeof args.detail === "string" ? `: ${args.detail}` : ""
        }`
    );
    this.name = "ApiError";
    this.status = args.status;
    this.path = args.path;
    this.detail = args.detail;
  }
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function isConflict(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409;
}

export function isRateLimited(error: unknown): boolean {
  return error instanceof ApiError && error.status === 429;
}

export function isUnavailable(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 408 ||
      error.status === 429 ||
      error.status === 502 ||
      error.status === 503 ||
      error.status === 504)
  );
}
