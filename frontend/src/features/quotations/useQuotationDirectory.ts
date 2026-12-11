import { useEffect, useMemo, useState } from 'react';
import type { Member } from '@/types/user';
import { startReadRequest } from '@/lib/read-request';
import type { QuotationResponse } from './quotation-contracts';
import { quotationService } from './mock-quotation-service';
import { readQuotationDirectory } from './quotation-directory';

type DirectoryResult = { status: 'success'; quotations: QuotationResponse[] } | { status: 'error' };
type DirectoryState = DirectoryResult | { status: 'loading' };

export function useQuotationDirectory(member: Member, enabled: boolean, customerId?: string) {
  const [attempt, setAttempt] = useState(0);
  const request = useMemo(
    () => ({ member, enabled, customerId, attempt }),
    [member, enabled, customerId, attempt],
  );
  const [completed, setCompleted] = useState<{
    request: typeof request;
    result: DirectoryResult;
  } | null>(null);

  useEffect(() => {
    if (!request.enabled) return;
    return startReadRequest<DirectoryResult>(
      async () => ({
        status: 'success',
        quotations: await readQuotationDirectory(
          quotationService,
          request.member,
          request.customerId,
        ),
      }),
      () => ({ status: 'error' }),
      (result) => setCompleted({ request, result }),
    );
  }, [request]);

  const state: DirectoryState = !enabled
    ? { status: 'success', quotations: [] }
    : completed?.request === request
      ? completed.result
      : { status: 'loading' };

  return { state, retry: () => setAttempt((previous) => previous + 1) };
}
