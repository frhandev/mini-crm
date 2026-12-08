import { useEffect, useMemo, useState } from 'react';

import type { Member } from '@/types/user';

import { customerService } from './mock-customer-service';

import { startCustomerDetailRequest, type CustomerDetailResult } from './customer-details';

type CustomerDetailState = CustomerDetailResult | { status: 'loading' } | { status: 'idle' };

export function useCustomerDetails(member: Member, id: string | undefined, enabled: boolean) {
  const [attempt, setAttempt] = useState(0);

  const request = useMemo(() => ({ member, id, enabled, attempt }), [member, id, enabled, attempt]);

  const [completed, setCompleted] = useState<{
    request: typeof request;
    result: CustomerDetailResult;
  } | null>(null);

  useEffect(() => {
    if (!request.enabled || !request.id) return;

    return startCustomerDetailRequest(customerService, request.member, request.id, (result) => {
      setCompleted({ request, result });
    });
  }, [request]);

  const state: CustomerDetailState = !enabled
    ? { status: 'idle' }
    : !id
      ? { status: 'missing' }
      : completed?.request === request
        ? completed.result
        : { status: 'loading' };

  return {
    state,
    retry: () => setAttempt((previous) => previous + 1),
  };
}
