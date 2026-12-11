import { useEffect, useMemo, useState } from 'react';
import type { Customer } from '@/types/customer';
import type { Member } from '@/types/user';
import { startReadRequest } from '@/lib/read-request';
import { customerService } from './mock-customer-service';
import { readCustomerDirectory } from './customer-directory';

type DirectoryResult = { status: 'success'; customers: Customer[] } | { status: 'error' };
type DirectoryState = { status: 'loading' } | DirectoryResult;

export function useCustomerDirectory(member: Member, enabled: boolean) {
  const [attempt, setAttempt] = useState(0);
  const request = useMemo(() => ({ member, enabled, attempt }), [member, enabled, attempt]);
  const [completed, setCompleted] = useState<{
    request: typeof request;
    result: DirectoryResult;
  } | null>(null);

  useEffect(() => {
    if (!request.enabled) return;
    return startReadRequest<DirectoryResult>(
      async () => ({
        status: 'success',
        customers: await readCustomerDirectory(customerService, request.member),
      }),
      () => ({ status: 'error' }),
      (result) => setCompleted({ request, result }),
    );
  }, [request]);

  const state: DirectoryState = !enabled
    ? { status: 'success', customers: [] }
    : completed?.request === request
      ? completed.result
      : { status: 'loading' };

  return { state, retry: () => setAttempt((previous) => previous + 1) };
}
