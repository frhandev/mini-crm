import { ApiError } from './api-error.ts';

export function getReadErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Oturum açmanız gerekiyor.';
    if (error.status === 403) return 'Bu işlem için yetkiniz bulunmuyor.';
  }
  return fallback;
}

// Preserve the existing detail-route policy for invalid and missing identifiers.
export function isMissingReadError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 400 || error.status === 404);
}

// Cancellation suppresses delivery, not the underlying request. Never use for writes.
export function startReadRequest<T>(
  load: () => T | Promise<T>,
  onError: (error: unknown) => T,
  onResult: (result: T) => void,
): () => void {
  let active = true;

  async function run() {
    let result: T;
    try {
      result = await load();
    } catch (error) {
      if (!active) return;
      result = onError(error);
    }
    if (active) onResult(result);
  }

  void run();
  return () => {
    active = false;
  };
}

type ReadSource = {
  status: 'idle' | 'loading' | 'success' | 'missing' | 'error';
  retry: () => void;
};

export type ReadFeedback =
  { status: 'ready' } | { status: 'loading' } | { status: 'error'; retry: () => void };

// Errors take priority over loading: a failed source must not be hidden by a pending one.
export function getReadFeedback(sources: readonly ReadSource[]): ReadFeedback {
  const failed = sources.filter((source) => source.status === 'error');
  if (failed.length) {
    return {
      status: 'error',
      retry: () => {
        for (const source of failed) source.retry();
      },
    };
  }
  return sources.some((source) => source.status === 'loading')
    ? { status: 'loading' }
    : { status: 'ready' };
}
