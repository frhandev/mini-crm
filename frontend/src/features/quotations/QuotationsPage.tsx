import { useEffect, useReducer } from 'react';

import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { Header } from '@/components/shared/Header';
import { Panel } from '@/components/shared/Panel';
import { SearchBox } from '@/components/shared/SearchBox';
import { Pages } from '@/components/shared/Pages';
import { Empty } from '@/components/shared/Empty';

import { QuotationTable } from './components/QuotationTable';

import { statusLabels } from '@/lib/status-labels';

import type { Customer } from '@/types/customer';
import type { Go } from '@/app/navigation';

import { scheduleSearchCommit, getPageRecovery } from '../customers/customer-list-query';

import {
  initialQuotationListControls,
  quotationListReducer,
  isQuotationSearchPending,
  toQuotationListQuery,
} from './quotation-list-query';

import { useQuotations } from './useQuotations';

type QuotationsPageProps = {
  customers: Customer[];
  go: Go;
  empty?: boolean;
};

export function QuotationsPage({ customers, go, empty = false }: QuotationsPageProps) {
  const [controls, dispatch] = useReducer(quotationListReducer, initialQuotationListControls);

  const pendingSearch = controls.searchInput.trim();

  const searchPending = isQuotationSearchPending(controls);

  useEffect(() => {
    if (!searchPending) return;

    return scheduleSearchCommit(pendingSearch, (value) => {
      dispatch({
        type: 'searchCommitted',
        value,
      });
    });
  }, [pendingSearch, searchPending]);

  const { state, retry } = useQuotations(toQuotationListQuery(controls), empty, !searchPending);

  const recoveryPage = state.status === 'success' ? getPageRecovery(state.data) : null;

  return (
    <>
      <Header title="Teklifler" description="Satış tekliflerini ve güncel durumlarını takip edin.">
        <Button onClick={() => go('newQuote')}>
          <Plus />
          Yeni Teklif
        </Button>
      </Header>

      <Panel title="Teklif listesi">
        <div className="toolbar">
          <SearchBox
            value={controls.searchInput}
            change={(value) =>
              dispatch({
                type: 'searchChanged',
                value,
              })
            }
            hint="Teklif numarası ara"
          />

          <select
            aria-label="Durum"
            value={controls.status}
            onChange={(event) => {
              const value = event.target.value;

              if (
                value === '' ||
                value === 'Draft' ||
                value === 'Sent' ||
                value === 'Accepted' ||
                value === 'Rejected'
              ) {
                dispatch({
                  type: 'statusChanged',
                  value,
                });
              }
            }}
          >
            <option value="">Tüm durumlar</option>

            {Object.entries(statusLabels).map(([key, value]) => (
              <option key={key} value={key}>
                {value}
              </option>
            ))}
          </select>

          <select
            aria-label="Müşteri"
            value={controls.customerId}
            onChange={(event) =>
              dispatch({
                type: 'customerChanged',
                value: event.target.value,
              })
            }
          >
            <option value="">Tüm müşteriler</option>

            {customers.map((customer) => (
              <option value={customer.id} key={customer.id}>
                {customer.companyName}
              </option>
            ))}
          </select>

          <select
            aria-label="Tarihe göre sırala"
            value={controls.sortOrder}
            onChange={(event) => {
              const value = event.target.value;

              if (value === 'newest' || value === 'oldest') {
                dispatch({
                  type: 'sortChanged',
                  value,
                });
              }
            }}
          >
            <option value="newest">En yeni önce</option>

            <option value="oldest">En eski önce</option>
          </select>
        </div>

        {state.status === 'loading' && (
          <div role="status" aria-label="Teklifler yükleniyor" className="skeleton" />
        )}

        {state.status === 'error' && (
          <div className="empty">
            <p role="alert">{state.message}</p>

            <Button variant="outline" onClick={retry}>
              Tekrar dene
            </Button>
          </div>
        )}

        {state.status === 'success' && (
          <>
            {recoveryPage !== null ? (
              <>
                <Empty text="Bu sayfada kayıt bulunamadı." />

                <Button
                  variant="outline"
                  onClick={() =>
                    dispatch({
                      type: 'pageChanged',
                      value: recoveryPage,
                    })
                  }
                >
                  Geçerli sayfaya dön ({recoveryPage})
                </Button>
              </>
            ) : state.data.items.length === 0 ? (
              <Empty
                text={
                  controls.search || controls.status || controls.customerId
                    ? 'Aramanızla eşleşen kayıt bulunamadı.'
                    : undefined
                }
              />
            ) : (
              <QuotationTable rows={state.data.items} customers={customers} go={go} />
            )}

            {recoveryPage === null && (
              <Pages
                count={state.data.totalCount}
                page={state.data.page}
                size={state.data.pageSize}
                change={(value) =>
                  dispatch({
                    type: 'pageChanged',
                    value,
                  })
                }
              />
            )}
          </>
        )}
      </Panel>
    </>
  );
}
