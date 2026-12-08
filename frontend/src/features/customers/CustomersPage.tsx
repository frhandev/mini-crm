import { useState } from 'react';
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

import type { CustomerSortOrder } from './customer-contracts';
import { useCustomers } from './useCustomers';

type CustomersPageProps = {
  go: Go;
  empty?: boolean;
};

const PAGE_SIZE = 6;

export function CustomersPage({ go, empty = false }: CustomersPageProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');

  const [order, setOrder] = useState<CustomerSortOrder>('newest');

  const [page, setPage] = useState(1);

  const { state, retry } = useCustomers(
    {
      search,

      isArchived: filter === '' ? undefined : filter === 'true',

      sortOrder: order,
      page,
      pageSize: PAGE_SIZE,
    },
    empty,
  );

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
            value={search}
            change={(value) => {
              setSearch(value);
              setPage(1);
            }}
            hint="Ad, şirket veya e-posta ara"
          />

          <select
            aria-label="Durum"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Tüm durumlar</option>
            <option value="false">Aktif</option>
            <option value="true">Arşivlendi</option>
          </select>

          <select
            aria-label="Tarihe göre sırala"
            value={order}
            onChange={(event) => {
              setOrder(event.target.value === 'oldest' ? 'oldest' : 'newest');

              setPage(1);
            }}
          >
            <option value="newest">En yeni önce</option>

            <option value="oldest">En eski önce</option>
          </select>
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
            {state.data.items.length === 0 ? (
              state.data.totalCount > 0 ? (
                <>
                  <Empty text="Bu sayfada kayıt bulunamadı." />

                  <Button variant="outline" onClick={() => setPage(1)}>
                    İlk sayfaya dön
                  </Button>
                </>
              ) : (
                <Empty
                  text={search || filter ? 'Aramanızla eşleşen kayıt bulunamadı.' : undefined}
                />
              )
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

            {(state.data.items.length > 0 || state.data.totalCount === 0) && (
              <Pages
                count={state.data.totalCount}
                page={state.data.totalCount === 0 ? 1 : state.data.page}
                size={state.data.pageSize}
                change={setPage}
              />
            )}
          </>
        )}
      </Panel>
    </>
  );
}
