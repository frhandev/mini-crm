import type {
  CustomerListQuery,
  CustomerListResponse,
  CustomerSortOrder,
} from './customer-contracts';

export const CUSTOMER_PAGE_SIZE = 6;
export const SEARCH_DEBOUNCE_MS = 300;

export type CustomerArchiveFilter = 'all' | 'active' | 'archived';

export type CustomerListControls = {
  searchInput: string;
  search: string;
  filter: CustomerArchiveFilter;
  sortOrder: CustomerSortOrder;
  page: number;
};

export const initialCustomerListControls: CustomerListControls = {
  searchInput: '',
  search: '',
  filter: 'all',
  sortOrder: 'newest',
  page: 1,
};

export type CustomerListAction =
  | { type: 'searchChanged'; value: string }
  | { type: 'searchCommitted'; value: string }
  | { type: 'filterChanged'; value: CustomerArchiveFilter }
  | { type: 'sortChanged'; value: CustomerSortOrder }
  | { type: 'pageChanged'; value: number }
  | { type: 'reset' };

export function customerListReducer(
  state: CustomerListControls,
  action: CustomerListAction,
): CustomerListControls {
  switch (action.type) {
    case 'searchChanged':
      return { ...state, searchInput: action.value };

    case 'searchCommitted': {
      const search = action.value.trim();

      if (search !== state.searchInput.trim() || search === state.search) {
        return state;
      }

      return { ...state, search, page: 1 };
    }

    case 'filterChanged':
      return state.filter === action.value ? state : { ...state, filter: action.value, page: 1 };

    case 'sortChanged':
      return state.sortOrder === action.value
        ? state
        : { ...state, sortOrder: action.value, page: 1 };

    case 'pageChanged':
      return Number.isSafeInteger(action.value) && action.value > 0
        ? { ...state, page: action.value }
        : state;

    case 'reset':
      return { ...initialCustomerListControls };
  }
}

export function isSearchPending(state: CustomerListControls): boolean {
  return state.searchInput.trim() !== state.search;
}

export function toCustomerListQuery(state: CustomerListControls): CustomerListQuery {
  return {
    search: state.search,
    isArchived: state.filter === 'all' ? undefined : state.filter === 'archived',
    sortOrder: state.sortOrder,
    page: state.page,
    pageSize: CUSTOMER_PAGE_SIZE,
  };
}

export function scheduleSearchCommit(value: string, commit: (value: string) => void): () => void {
  const timer = setTimeout(() => commit(value), SEARCH_DEBOUNCE_MS);

  return () => clearTimeout(timer);
}

export function getPageRecovery(
  data: Pick<CustomerListResponse, 'page' | 'totalPages'>,
): number | null {
  const lastPage = Math.max(1, data.totalPages);

  return data.page > lastPage ? lastPage : null;
}
