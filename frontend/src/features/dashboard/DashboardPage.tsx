import { useState } from 'react';
import type { Customer } from '@/types/customer';
import type { QuotationResponse } from '../quotations/quotation-contracts';
import {
  ArrowRight,
  CalendarDays,
  CheckCheck,
  Files,
  Plus,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Header } from '@/components/shared/Header';
import { Empty } from '@/components/shared/Empty';
import { date } from '@/lib/formatters';
import { formatMinorUnits } from '../quotations/quotation-money';
import { QuotationStatusChart } from './components/QuotationStatusChart';
import { QuotationTrendChart } from './components/QuotationTrendChart';
import { Panel } from '@/components/shared/Panel';
import { QuotationTable } from '../quotations/components/QuotationTable';
import type { Go } from '@/app/navigation';
import { buildDashboardSummary, formatDashboardDate } from './dashboard-metrics';

export function Dashboard({
  customers,
  quotes,
  go,
  empty,
}: {
  customers: Customer[];
  quotes: QuotationResponse[];
  go: Go;
  empty: boolean;
}) {
  // One clock snapshot for the entire screen. Navigation reloads the dashboard.
  const [asOf] = useState(() => new Date());
  const summary = buildDashboardSummary(empty ? [] : customers, empty ? [] : quotes);
  const noRecords = summary.customerCount === 0 && summary.quotationCount === 0;
  const cards = [
    {
      label: 'Toplam müşteri',
      value: summary.customerCount,
      sub: summary.activeCustomerCount + ' aktif müşteri',
      icon: Users,
    },
    {
      label: 'Toplam teklif',
      value: summary.quotationCount,
      sub: summary.draftCount + ' taslak teklif',
      icon: Files,
    },
    {
      label: 'Toplam teklif tutarı',
      value: formatMinorUnits(summary.totalMinor),
      sub: 'Tüm teklifler',
      icon: Wallet,
    },
    {
      label: 'Kabul edilen',
      value: summary.acceptedCount,
      sub: formatMinorUnits(summary.acceptedMinor) + ' teklif tutarı',
      icon: CheckCheck,
    },
  ];

  return (
    <>
      <Header title="Genel Bakış" description="Müşterileriniz ve satış teklifleriniz bir arada.">
        <Button variant="outline" onClick={() => go('newCustomer')}>
          <UserPlus />
          Yeni Müşteri
        </Button>
        <Button onClick={() => go('newQuote')}>
          <Plus />
          Yeni Teklif
        </Button>
      </Header>
      <div className="overview-label">
        <h2>Satış özeti</h2>
        <span>
          <CalendarDays size={15} />
          {formatDashboardDate(asOf)}
        </span>
      </div>
      <div className="stats">
        {cards.map(({ label, value, sub, icon: Icon }, i) => (
          <section className="stat" key={label}>
            <div>
              <span className={'stat-icon tone-' + i}>
                <Icon size={17} />
              </span>
              <h3>{label}</h3>
            </div>
            <strong>{value}</strong>
            <small>{noRecords ? 'Henüz veri yok' : sub}</small>
          </section>
        ))}
      </div>
      {noRecords ? (
        <Empty text="Satış hareketleri ilk teklifinizle burada görünecek." />
      ) : (
        <>
          <div className="charts">
            <QuotationTrendChart quotes={quotes} asOf={asOf} />
            <QuotationStatusChart rows={summary.statusRows} total={summary.quotationCount} />
          </div>
          <Panel
            title="Son teklifler"
            action={
              <button className="link" onClick={() => go('quotes')}>
                Tüm teklifler <ArrowRight size={15} />
              </button>
            }
          >
            {summary.recentQuotations.length ? (
              <QuotationTable rows={summary.recentQuotations} customers={customers} go={go} />
            ) : (
              <Empty text="Henüz teklif bulunmuyor." />
            )}
          </Panel>
          <Panel title="Son eklenen müşteriler">
            {summary.recentCustomers.length ? (
              <ul className="activity-feed">
                {summary.recentCustomers.map((customer) => (
                  <li key={customer.id}>
                    <UserPlus size={17} />
                    <button className="reference" onClick={() => go('customer', customer.id)}>
                      {customer.companyName}
                    </button>
                    <span>{customer.isArchived ? 'Arşivli müşteri' : 'Aktif müşteri'}</span>
                    <small>{date(customer.createdAt)}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty text="Henüz müşteri bulunmuyor." />
            )}
          </Panel>
        </>
      )}
    </>
  );
}
