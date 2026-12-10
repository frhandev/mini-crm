import { useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/features/auth/useAuth';

import type { QuotationListQuery } from './quotation-contracts';

import {
  startQuotationListRequest,
  type QuotationListResult,
  type QuotationListState,
} from './quotation-list-loader';

import { quotationService } from './mock-quotation-service';

export function useQuotations(query: QuotationListQuery, forceEmpty = false, enabled = true) {
  const { user } = useAuth();

  const [attempt, setAttempt] = useState(0);

  const { search = '', status, customerId, page = 1, pageSize = 20, sortOrder = 'newest' } = query;

  const request = useMemo(
    () => ({
      actor: user,

      query: {
        search,
        status,
        customerId,
        page,
        pageSize,
        sortOrder,
      },

      forceEmpty,
      enabled,
      attempt,
    }),
    [user, search, status, customerId, page, pageSize, sortOrder, forceEmpty, enabled, attempt],
  );

  const [completed, setCompleted] = useState<{
    request: typeof request;
    result: QuotationListResult;
  } | null>(null);

  useEffect(() => {
    if (request.forceEmpty || !request.enabled) {
      return;
    }

    return startQuotationListRequest(quotationService, request.actor, request.query, (result) => {
      setCompleted({
        request,
        result,
      });
    });
  }, [request]);

  let state: QuotationListState = {
    status: 'loading',
  };

  if (forceEmpty) {
    state = {
      status: 'success',

      data: {
        items: [],
        page: 1,
        pageSize,
        totalCount: 0,
        totalPages: 0,
      },
    };
  } else if (enabled && completed?.request === request) {
    state = completed.result;
  }

  function retry() {
    setAttempt((previous) => previous + 1);
  }

  return {
    state,
    retry,
  };
}
