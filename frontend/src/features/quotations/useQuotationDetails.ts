import { useEffect, useMemo, useState } from 'react';
import type { Member } from '@/types/user';
import { quotationService } from './mock-quotation-service';
import { startQuotationDetailRequest, type QuotationDetailResult } from './quotation-details';

type QuotationDetailState = QuotationDetailResult | { status: 'loading' } | { status: 'idle' };

export function useQuotationDetails(member: Member, id: string | undefined, enabled: boolean) {
  const [attempt, setAttempt] = useState(0);
  const request = useMemo(() => ({ member, id, enabled, attempt }), [member, id, enabled, attempt]);

  const [completed, setCompleted] = useState<{
    request: typeof request;
    result: QuotationDetailResult;
  } | null>(null);

  useEffect(() => {
    if (!request.enabled || !request.id) return;

    return startQuotationDetailRequest(quotationService, request.member, request.id, (result) => {
      setCompleted({ request, result });
    });
  }, [request]);

  const state: QuotationDetailState = !enabled
    ? { status: 'idle' }
    : !id
      ? { status: 'missing' }
      : completed?.request === request
        ? completed.result
        : { status: 'loading' };

  return { state, retry: () => setAttempt((previous) => previous + 1) };
}
