import { useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/features/auth/useAuth';

import type { CustomerListQuery } from './customer-contracts';

import {
  startCustomerListRequest,
  type CustomerListResult,
  type CustomerListState,
} from './customer-list-loader';

import { customerService } from './mock-customer-service';

export function useCustomers(query: CustomerListQuery, forceEmpty = false, enabled = true) {
  const { user } = useAuth();

  const [attempt, setAttempt] = useState(0);

  const { search = '', isArchived, page = 1, pageSize = 20, sortOrder = 'newest' } = query;

  const request = useMemo(
    () => ({
      actor: user,

      query: {
        search,
        isArchived,
        page,
        pageSize,
        sortOrder,
      },

      forceEmpty,
      enabled,
      attempt,
    }),
    [user, search, isArchived, page, pageSize, sortOrder, forceEmpty, enabled, attempt],
  );

  const [completed, setCompleted] = useState<{
    request: typeof request;
    result: CustomerListResult;
  } | null>(null);

  useEffect(() => {
    if (request.forceEmpty || !request.enabled) {
      return;
    }

    return startCustomerListRequest(customerService, request.actor, request.query, (result) => {
      setCompleted({ request, result });
    });
  }, [request]);

  let state: CustomerListState = {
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

  return { state, retry };
}
