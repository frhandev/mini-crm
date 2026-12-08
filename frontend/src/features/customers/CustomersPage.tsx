import { useEffect, useReducer } from 'react';
import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Header } from '@/components/shared/Header';
import { Panel } from '@/components/shared/Panel';
import { SearchBox } from '@/components/shared/SearchBox';
import { Pages } from '@/components/shared/Pages';
import { Table } from '@/components/shared/Table';
import { Empty } from '@/components/shared/Empty';
import { StatusBadge } from '@/components/shared/StatusBadge';

import { date } from '@/lib/formatters';
import type { Go } from '@/app/navigation';

import {
  customerListReducer,
  initialCustomerListControls,
  isSearchPending,
  toCustomerListQuery,
  scheduleSearchCommit,
  getPageRecovery,
} from './customer-list-query';

import { useCustomers } from './useCustomers';

type CustomersPageProps = {
  go: Go;
  empty?: boolean;
};

export function CustomersPage({ go, empty = false }: CustomersPageProps) {
  const [controls, dispatch] = useReducer(customerListReducer, initialCustomerListControls);

  const pendingSearch = controls.searchInput.trim();
  const searchPending = isSearchPending(controls);

  useEffect(() => {
    if (!searchPending) return;

    return scheduleSearchCommit(pendingSearch, (value) => {
      dispatch({
        type: 'searchCommitted',
        value,
      });
    });
  }, [pendingSearch, searchPending]);

  const { state, retry } = useCustomers(toCustomerListQuery(controls), empty, !searchPending);

  const recoveryPage = state.status === 'success' ? getPageRecovery(state.data) : null;

  return (
    <>
      <Header title="Müşteriler" description="Müşteri kayıtlarını ve iletişim bilgilerini yönetin.">
        <Button onClick={() => go('newCustomer')}>
          <Plus />
          Yeni Müşteri
        </Button>
      </Header>

      <Panel title="Müşteri listesi">
        <div className="toolbar">
          <SearchBox
            value={controls.searchInput}
            change={(value) =>
              dispatch({
                type: 'searchChanged',
                value,
              })
            }
            hint="Ad, şirket veya e-posta ara"
          />

          <select
            aria-label="Durum"
            value={controls.filter}
            onChange={(event) => {
              const value = event.target.value;

              if (value === 'all' || value === 'active' || value === 'archived') {
                dispatch({
                  type: 'filterChanged',
                  value,
                });
              }
            }}
          >
            <option value="all">Tüm durumlar</option>

            <option value="active">Aktif</option>

            <option value="archived">Arşivlendi</option>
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

          <Button variant="outline" onClick={() => dispatch({ type: 'reset' })}>
            Temizle
          </Button>
        </div>

        {state.status === 'loading' && (
          <div role="status" aria-label="Müşteriler yükleniyor" className="skeleton" />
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
                  controls.search || controls.filter !== 'all'
                    ? 'Aramanızla eşleşen kayıt bulunamadı.'
                    : undefined
                }
              />
            ) : (
              <Table
                heads={['Şirket / Yetkili', 'E-posta', 'Telefon', 'Durum', 'Oluşturulma', 'İşlem']}
              >
                {state.data.items.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <button className="reference" onClick={() => go('customer', customer.id)}>
                        {customer.companyName}
                      </button>

                      <small>{customer.name}</small>
                    </td>

                    <td>{customer.email}</td>

                    <td>{customer.phone}</td>

                    <td>
                      <StatusBadge status={customer.isArchived ? 'Archived' : 'Active'} />
                    </td>

                    <td>{date(customer.createdAt)}</td>

                    <td>
                      <button className="link" onClick={() => go('editCustomer', customer.id)}>
                        Düzenle
                      </button>
                    </td>
                  </tr>
                ))}
              </Table>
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
