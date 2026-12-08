import { useEffect, useMemo, useState } from 'react';

import type { Customer } from '@/types/customer';
import type { Member } from '@/types/user';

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

    let active = true;

    void readCustomerDirectory(customerService, request.member).then(
      (customers) => {
        if (active) {
          setCompleted({
            request,
            result: { status: 'success', customers },
          });
        }
      },
      () => {
        if (active) {
          setCompleted({
            request,
            result: { status: 'error' },
          });
        }
      },
    );

    return () => {
      active = false;
    };
  }, [request]);

  const state: DirectoryState = !enabled
    ? { status: 'success', customers: [] }
    : completed?.request === request
      ? completed.result
      : { status: 'loading' };

  return {
    state,
    retry: () => setAttempt((previous) => previous + 1),
  };
}
