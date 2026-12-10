import type { Status } from '@/types/quotation';

import type { QuotationListQuery, QuotationSortOrder } from './quotation-contracts.ts';

export const QUOTATION_PAGE_SIZE = 6;

export type QuotationListControls = {
  searchInput: string;
  search: string;
  status: Status | '';
  customerId: string;
  sortOrder: QuotationSortOrder;
  page: number;
};

export const initialQuotationListControls: QuotationListControls = {
  searchInput: '',
  search: '',
  status: '',
  customerId: '',
  sortOrder: 'newest',
  page: 1,
};

export type QuotationListAction =
  | { type: 'searchChanged'; value: string }
  | { type: 'searchCommitted'; value: string }
  | { type: 'statusChanged'; value: Status | '' }
  | { type: 'customerChanged'; value: string }
  | { type: 'sortChanged'; value: QuotationSortOrder }
  | { type: 'pageChanged'; value: number };

export function quotationListReducer(
  state: QuotationListControls,
  action: QuotationListAction,
): QuotationListControls {
  switch (action.type) {
    case 'searchChanged':
      return {
        ...state,
        searchInput: action.value,
      };

    case 'searchCommitted': {
      const search = action.value.trim();

      if (search !== state.searchInput.trim() || search === state.search) {
        return state;
      }

      return {
        ...state,
        search,
        page: 1,
      };
    }

    case 'statusChanged':
      return state.status === action.value
        ? state
        : {
            ...state,
            status: action.value,
            page: 1,
          };

    case 'customerChanged':
      return state.customerId === action.value
        ? state
        : {
            ...state,
            customerId: action.value,
            page: 1,
          };

    case 'sortChanged':
      return state.sortOrder === action.value
        ? state
        : {
            ...state,
            sortOrder: action.value,
            page: 1,
          };

    case 'pageChanged':
      return Number.isSafeInteger(action.value) && action.value > 0
        ? {
            ...state,
            page: action.value,
          }
        : state;
  }
}

export function isQuotationSearchPending(state: QuotationListControls): boolean {
  return state.searchInput.trim() !== state.search;
}

export function toQuotationListQuery(state: QuotationListControls): QuotationListQuery {
  return {
    search: state.search,
    status: state.status || undefined,
    customerId: state.customerId || undefined,
    sortOrder: state.sortOrder,
    page: state.page,
    pageSize: QUOTATION_PAGE_SIZE,
  };
}
